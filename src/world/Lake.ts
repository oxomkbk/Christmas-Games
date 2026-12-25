import * as THREE from 'three';
import { shader } from '../core/shared';
import { snowSurface } from '../textures/procedural';
import { ICE_Y } from './Layout';
import { LED } from '../show/Led';

/** Frozen lake and river: black ice, cracks, drifts, a ribbon of open water and true mirror reflections. */
export class Lake {
  mesh: THREE.Mesh; rt: THREE.WebGLRenderTarget; enabled = true; private vc = new THREE.PerspectiveCamera(); private tm = new THREE.Matrix4(); private u; private frame = 0; every = 1;
  constructor(size = 1024) {
    this.rt = new THREE.WebGLRenderTarget(size, Math.round(size * 0.6), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
    const sn = snowSurface();
    this.u = { tR: { value: this.rt.texture }, uTM: { value: this.tm }, uHas: { value: 1 }, tSn: { value: sn.normalMap }, uIce: { value: new THREE.Color(0x0a2136) }, uGlowIce: { value: 0 }, ...LED };
    const g = new THREE.PlaneGeometry(620, 620, 1, 1); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, shader({
      uniforms: this.u,
      vertexShader: 'varying vec3 vWP; varying vec4 vR; uniform mat4 uTM; void main(){ vec4 w = modelMatrix*vec4(position,1.); vWP = w.xyz; vR = uTM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `varying vec3 vWP; varying vec4 vR; uniform sampler2D tR, tSn; uniform float uHas, uGlowIce; uniform vec3 uIce; uniform sampler2D tLed; uniform vec4 uLed;
        float vor(vec2 p, out float id){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y); vec2 o = vec2(hash21(i+g),hash21(i+g+37.)); float d = length(g+o-f); if(d<a){ b = a; a = d; id = hash21(i+g+11.); } else if(d<b) b = d; } return b-a; }
        void main(){
          vec3 V = normalize(cameraPosition-vWP); float dist = length(cameraPosition-vWP); vec2 p = vWP.xz;
          float n1 = texture2D(uNoise,p*.011).r, n2 = texture2D(uNoise,p*.047+.3).g, n3 = texture2D(uNoise,p*.21).r;
          // open water where the river runs fast
          float water = smoothstep(.0,1.,smoothstep(76.,84.,p.x)*(1.-smoothstep(96.,122.,p.x+p.y*.18))*smoothstep(.40,.56,n2+.10*n1)*step(p.y,112.));
          float quay = exp(-pow(p.x/34.,2.))*smoothstep(122.,70.,p.y)*smoothstep(48.,56.,p.y); float drift = smoothstep(.50,.66,n1*.55+n2*.42+n3*.12-.05-.15*quay)*(1.-water)*.92;
          vec2 t = texture2D(tSn,p*.09).rg*2.-1.; vec2 t2 = texture2D(uNoise,p*.35).rg-.5;
          vec3 N = normalize(vec3(t.x*.006+t2.x*.005,1.,t.y*.006+t2.y*.005));
          vec2 fl = vec2(-uTime*.05,uTime*.09); vec2 w1 = texture2D(uNoise,p*.12+fl).rg-.5, w2 = texture2D(uNoise,p*.31-fl.yx*1.7).rg-.5;
          N = normalize(mix(N,vec3((w1.x+w2.x)*.20,1.,(w1.y+w2.y)*.20),water));
          float fr = .05+.95*pow(1.-max(dot(V,N),0.),4.6); fr = mix(fr, min(1.,fr*1.15), water);
          vec2 suv = vR.xy/vR.w; suv += N.xz*mix(1.6,.55,water)/(1.+dist*.02);
          float blur = mix(.2+1.5*n2*n2,.4,water); vec3 refl;
          if(uHas>.5) refl = textureLod(tR,suv,blur).rgb; else { vec3 r = reflect(-V,N); refl = fogColor(r)*1.1; float s = dot(normalize(vec2(-vWP.x,-vWP.z)),normalize(r.xz+1e-4)); float br = texture2D(uNoise,p*vec2(.22,.05)).r; refl += uTreeCol*uTreePow*uTreeLit*.75*exp(-pow((1.-s)*150.,.8))*smoothstep(.36,.05,r.y)*smoothstep(.25,.75,br+.12); }
          // layered depth: cracks at two scales, air bubbles
          float id; vec2 pc = p*.105+(texture2D(uNoise,p*.03).rg-.5)*.9; float c1 = vor(pc,id); float id2; vec2 par = -V.xz/max(V.y,.12)*.25; float c2 = vor((p+par)*.31+(texture2D(uNoise,p*.08).rg-.5)*.8,id2);
          float aa = 1.+dist*.02; float crack = (1.-smoothstep(0.,.018*aa,c1))*.85/aa+(1.-smoothstep(0.,.02*aa,c2))*.34/aa; crack *= smoothstep(.36,.6,texture2D(uNoise,p*.018+.5).r)*(1.-smoothstep(60.,170.,dist));
          float bub = smoothstep(.80,.92,texture2D(uNoise,p*.9+par*.4).g)*.25*(1.-smoothstep(4.,30.,dist));
          vec3 li = worldLight(vWP,vec3(0.,1.,0.)); vec3 amb = uMoonCol*.42+uFogCol*1.6;
          vec3 deep = uIce*(.55+.9*n3)*(amb*1.3+li*.10)+uIce*vec3(.35,.8,1.)*uGlowIce*(.3+pow(n3,2.));
          vec3 ice = deep+(vec3(.62,.78,.95)*(amb*.55+li*.35))*(crack+bub);
          float scr = smoothstep(.62,.75,texture2D(uNoise,vec2(p.x*.02+p.y*.31,p.y*.02-p.x*.05)*1.3).b)*.05; ice += (amb+li)*scr*(1.-water);
          vec3 c = mix(mix(ice,vec3(.004,.010,.018),water),refl,clamp(fr*1.25+.16,0.,1.)*(1.-crack*.5));
          c += refl*.06;
          vec3 sN = normalize(vec3(t.x*.5,1.,t.y*.5)+vec3(dFdx(drift),0.,dFdy(drift))*0.);
          vec3 snow = vec3(.80,.86,.96)*uSnowTint*(uMoonCol*.52*max(dot(sN,normalize(uMoonDir+vec3(0.,.4,0.))),0.)+uFogCol*1.2+vec3(.02,.03,.06)+worldLight(vWP,sN)*.95);
          c = mix(c,snow,drift);
          vec3 h = hash31(dot(floor(p*13.),vec2(1.,157.))); float sp = pow(max(0.,sin(dot(V,h*52.)+h.z*30.)),50.)*step(.8,h.x)*(1.-smoothstep(6.,45.,dist)); c += (uMoonCol*1.4+li)*sp*(drift*.8+.35)*uSparkle*2.;
          // low mist over the water
          float mist = smoothstep(.35,.8,texture2D(uNoise,p*.013+vec2(uTime*.004,uTime*.002)).r)*(.10+.42*water)*smoothstep(8.,60.,dist); c = mix(c,(uFogCol*1.7+uMoonCol*.10+li*.05),mist);
          if(uLed.x>.002){ // the ice is a dance floor
            vec2 g = p/1.5; vec2 id = floor(g), f = abs(fract(g)-.5); float px = fwidth(g.x)+fwidth(g.y); float tile = mix(smoothstep(.485,.43,max(f.x,f.y)),.78,smoothstep(.25,.9,px)); vec2 cc = (id+.5)*1.5-vec2(0.,112.); float b = uDance.y, m = uLed.y, rr = length(cc); vec3 L;
            if(m<.5){ float w = fract(rr*.028-b*.5); L = hue(rr*.006-b*.06)*(pow(w,3.)*1.5+.04); }
            else if(m<1.5){ vec2 q = floor((cc+vec2(300.))/7.5); float on = mod(q.x+q.y+floor(b),2.); L = hue(hash21(q)*.9+floor(b)*.13)*(on*(.35+1.1*uBeat)+.04); }
            else if(m<2.5){ float ci = floor((cc.x+72.)/9.); float h = eqAt(clamp(ci,0.,15.))*70.; float up = 44.-cc.y; L = step(0.,ci)*step(ci,15.)*step(up,h)*step(0.,up)*mix(hue(.33-.33*clamp(up/62.,0.,1.)),vec3(1.),smoothstep(h-3.,h,up)*.7)*1.2+vec3(.05,.02,.12); }
            else if(m<3.5){ float a = atan(cc.x,cc.y); float w = pow(.5+.5*sin(a*4.+rr*.11-b*3.14159),4.); L = hue(a*.159+b*.06)*w*1.3+.02; }
            else { vec2 u = vec2(cc.x/uLed.z+.5,.5-cc.y/uLed.w); float t = u.x>0.&&u.x<1.&&u.y>0.&&u.y<1. ? texture2D(tLed,u).r : 0.; L = mix(hue(cc.x*.004-b*.05)*vec3(.10,.05,.16)*(.6+.8*uBeat), mix(vec3(1.,.93,.72),hue(cc.x*.007-b*.12),.68)*(1.15+.6*uBeat), step(.5,t)); }
            float ex = smoothstep(1.02,.86,length(cc*vec2(1./100.,1./74.)+vec2(0.,-.24))); c = mix(c,c*.22,uLed.x*ex)+L*tile*uLed.x*ex*1.25+refl*fr*.25*uLed.x*ex; }
          gl_FragColor = vec4(applyFog(c,vWP,cameraPosition),1.); }`,
    }));
    this.mesh.position.set(0, ICE_Y, 0); this.mesh.name = 'ice';
  }
  setQuality(size: number, every: number) { this.enabled = size > 0; this.every = every; this.u.uHas.value = this.enabled ? 1 : 0; if (size > 0 && size !== this.rt.width) this.rt.setSize(size, Math.round(size * 0.6)); }
  /** Far above the ice nobody can tell, and a second look at the whole town is expensive. */
  mirror(on: boolean) { this.u.uHas.value = this.enabled && on ? 1 : 0; }
  render(R: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[], force = false) {
    if (!this.enabled || cam.position.y < ICE_Y) return; if (!force && this.frame++ % this.every) return;
    // is any water in view?
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (!f.intersectsSphere(LAKE_S) && !f.intersectsSphere(RIVER_S)) return;
    const v = this.vc; v.copy(cam, false); v.position.y = 2 * ICE_Y - cam.position.y; const d = new THREE.Vector3(); cam.getWorldDirection(d); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); d.y *= -1; up.y *= -1; up.negate(); v.up.copy(up); v.lookAt(v.position.clone().add(d)); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    // mirrored view: flip horizontally so that texture lookups line up
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ICE_Y).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
    const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); this.mesh.visible = false; const t = R.getRenderTarget(); R.setRenderTarget(this.rt); R.clear(); R.render(scene, v); R.setRenderTarget(t); hide.forEach((o, i) => (o.visible = vis[i])); this.mesh.visible = true;
  }
}
const LAKE_S = new THREE.Sphere(new THREE.Vector3(0, 0, 130), 100), RIVER_S = new THREE.Sphere(new THREE.Vector3(120, 0, 0), 110);
