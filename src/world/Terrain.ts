import * as THREE from 'three';
import { patch } from '../core/shared';
import { snowSurface, cobble } from '../textures/procedural';
import { groundHeight } from './Layout';

export function buildTerrain(groundMap: THREE.Texture, lite = false) {
  const A = lite ? 320 : 512, K = lite ? 1.6 : 1, rings: number[] = [0];
  for (let r = 1.2; r < 250; r += (r < 40 ? 2.2 : 1.75) * K) rings.push(r);
  for (let r = 252, s = 2.4 * K; r < 3600; r += s, s *= 1 + 0.036 * K) rings.push(r);
  const n = rings.length, pos = new Float32Array(n * (A + 1) * 3), idx = new Uint32Array((n - 1) * A * 6);
  let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j <= A; j++) {
    const a = ((j % A) / A) * Math.PI * 2, x = Math.sin(a) * rings[i], z = Math.cos(a) * rings[i];
    pos[k++] = x; pos[k++] = groundHeight(x, z); pos[k++] = z;
  }
  k = 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < A; j++) {
    const a = i * (A + 1) + j, b = a + A + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const nr = g.attributes.normal as THREE.BufferAttribute;                 // weld the seam
  for (let i = 0; i < n; i++) { const a = i * (A + 1), b = a + A; nr.setXYZ(b, nr.getX(a), nr.getY(a), nr.getZ(a)); }
  const snow = snowSurface(), cob = cobble();
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 }), {
    key: 'terrain',
    vertexWorld: '{ float r = length(vWP.xz); if(uDance.x>.002&&r>620.){ float a = atan(vWP.x,-vWP.z), e = eqAt(mod(floor((a+3.1416)*7.),16.)); vWP.y *= 1.+uDance.x*smoothstep(620.,1500.,r)*(.10+.55*e)*(1.-smoothstep(.0,.35,.35-abs(a+.55))); } }',
    uniforms: { tSnow: { value: snow.map }, tSnowN: { value: snow.normalMap }, tCob: { value: cob.map }, tCobN: { value: cob.normalMap }, tGround: { value: groundMap } },
    fragmentPars: /* glsl */ `
      uniform sampler2D tSnow, tSnowN, tCob, tCobN, tGround; float gPave, gRock, gAO, gDist; vec3 gM, gW;
      vec3 bump(vec3 n, vec3 t, float k){ t = t*2.-1.; return normalize(n + vec3(t.x,0.,t.y)*k); }`,
    diffuse: /* glsl */ `
      gDist = length(vWP-cameraPosition);
      vec2 guv = vWP.xz/FIELD+.5; gM = max(abs(guv.x-.5),abs(guv.y-.5))<.5 ? texture2D(tGround,guv).rgb : vec3(0.);
      float br = texture2D(uNoise,vWP.xz*.045).r, br2 = texture2D(uNoise,vWP.xz*.19).g;
      gPave = smoothstep(.42,.62,gM.r*.62+(br-.5)*.95+(br2-.5)*.8);
      gAO = 1.-gM.b*.72;
      vec3 sn = texture2D(tSnow,vWP.xz*.16).rgb*mix(vec3(1.),texture2D(tSnow,vWP.xz*.021).rgb,.6);
      sn = mix(sn, sn*vec3(.80,.83,.88), gM.g*.55*smoothstep(.35,.65,br2));
      vec2 px = dFdx(vWP.xz), py = dFdy(vWP.xz); vec3 cb = vec3(.8); if(gPave>.004){ cb = textureGrad(tCob,vWP.xz*.22,px*.22,py*.22).rgb*.62; cb = mix(cb, vec3(.8), .55*smoothstep(.4,.75,br2)); }
      diffuseColor.rgb = mix(sn*vec3(.84,.885,.96)*uSnowTint, cb, gPave)*gAO;`,
    rough: 'roughnessFactor = mix(.8,.38,gPave);',
    normal: /* glsl */ `
      { vec3 g = normalize(inverseTransformDirection(normal, viewMatrix));
        float far = smoothstep(40.,190.,gDist);
        vec2 qx = dFdx(vWP.xz), qy = dFdy(vWP.xz); vec3 n2 = texture2D(tSnowN,vWP.xz*.026).rgb;
        vec3 q = g; if(gDist<190.) q = bump(q,textureGrad(tSnowN,vWP.xz*.16,qx*.16,qy*.16).rgb,.42*(1.-far)); q = bump(q,n2,.34*(1.-.8*smoothstep(120.,500.,gDist)));
        if(gDist>300.){ vec3 dx = dFdx(vWP), dy = dFdy(vWP); q = bump(q,textureGrad(tSnowN,vWP.xz*.0042,qx*.0042,qy*.0042).rgb,.7*smoothstep(300.,900.,gDist)); q = bump(q,textureGrad(tSnowN,vWP.zy*.0052+vWP.xy*.004,dx.zy*.0052+dx.xy*.004,dy.zy*.0052+dy.xy*.004).rgb,.5*smoothstep(400.,900.,gDist)); }
        if(gPave>.004) q = normalize(mix(q,bump(g,textureGrad(tCobN,vWP.xz*.22,qx*.22,qy*.22).rgb,.75),gPave));
        float steep = 1.-q.y; float rn = texture2D(uNoise,vWP.xz*.0016+vWP.y*.004).r;
        gRock = smoothstep(.24,.42,steep+(rn-.5)*.24)*smoothstep(160.,520.,length(vWP.xz));
        vec3 rock = mix(vec3(.105,.115,.14),vec3(.20,.205,.225),texture2D(uNoise,vWP.xy*.011).g);
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, gRock*.9);
        normal = normalize((viewMatrix*vec4(q,0.)).xyz); }`,
    light: /* glsl */ `gW = wl; wl *= gAO;`,
    final: /* glsl */ `
      { // glitter: tiny mirror facets that flash as the camera moves
        float fade = (1.-smoothstep(10.,58.,gDist))*(1.-gPave)*uSparkle;
        if(fade>.01){ vec3 V = normalize(cameraPosition-vWP);
          for(int i=0;i<2;i++){ float sc = i==0?16.:7.; vec2 c = floor(vWP.xz*sc); vec3 h = hash31(dot(c,vec2(1.,157.3))+float(i)*91.7);
            vec2 f = fract(vWP.xz*sc)-.5-(h.xy-.5)*.6; float d = length(f);
            float fl = pow(max(0.,sin(dot(V,vec3(h.x,h.y,h.z)*46.)+h.z*40.)),42.);
            vec3 li = uMoonCol*1.6+gW*.9;
            outgoingLight += li*fl*smoothstep(.22,.0,d)*step(.72,h.z)*fade*4.; } } }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'terrain'; mesh.frustumCulled = false; mesh.renderOrder = 8; // last of the solid things: most of it is hidden behind the others
  return { mesh, snow };
}
