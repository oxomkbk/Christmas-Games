import * as THREE from 'three';

/** Side length (m) of the area covered by the baked light field and ground map. */
export const FIELD = 440;

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const col = (c: number) => ({ value: new THREE.Color(c) });
const num = (v: number) => ({ value: v });
const tex = () => ({ value: null as THREE.Texture | null });

/** One set of uniforms shared by every material, so the whole world changes mood together. */
export const U = {
  uTime: num(0),
  uWind: num(0.5),
  uMoonDir: v3(0.3, 0.4, -0.8),
  uMoonCol: col(0x9fb8e8),
  uFogCol: col(0x16243f),
  uFogHigh: col(0x0a1428),
  uFogWarm: col(0x3a2412),
  uFogDen: num(0.00095),
  uFogH: num(60),
  uLightMap: tex(),
  uLightDir: tex(),
  uVillage: num(1),
  uTreeCol: col(0xffb45c),
  uTreePow: num(1),
  uTreeLit: num(1),
  uTreeLow: num(0.0),
  uStarPow: num(1),
  uFlashPos: { value: [new THREE.Vector3(0, 200, 0), new THREE.Vector3(0, 200, 0), new THREE.Vector3(0, 200, 0), new THREE.Vector3(0, 200, 0)] },
  uFlashCol: { value: [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] },
  /** 1 while any firework is lighting the town: the loop costs too much to run for nothing. */
  uFlashOn: num(0),
  uAurora: col(0x000000),
  /** Rings of light that race across the whole town: x, z, radius, strength. */
  uWave: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uWaveCol: { value: [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] },
  /** The visitor's own light: position and intensity. */
  uPtr: { value: new THREE.Vector4(0, 5, 0, 0) },
  uPtrCol: col(0xffc060),
  uParty: num(0), uBeat: num(0),
  /** The choreography: dance amount, running beat, weightlessness 0..1, height of the flying tree (m). */
  uPal: { value: [new THREE.Color('#ffc46b'), new THREE.Color('#ff7a8a'), new THREE.Color('#8fc8ff')] },
  uDance: { value: new THREE.Vector4(0, 0, 0, 0) }, uDisco: num(0), uShake: num(0),
  uEq: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uTouch: { value: new THREE.Vector4(0.5, 0, 99, 0) },
  uSnowTint: col(0xffffff),
  uSparkle: num(1),
  uNoise: tex(),
  /** While the tree is being woken from the top: nothing below this height is lit yet. */
  uWake: num(-1),
  uPattern: num(0),
  uPatternMix: num(1),
  uPatternPrev: num(0),
};
export type Shared = typeof U;

export const GLSL_COMMON = /* glsl */ `
#define FIELD ${FIELD.toFixed(1)}
uniform float uFlashOn, uTime, uWind, uFogDen, uFogH, uVillage, uTreePow, uTreeLit, uTreeLow, uStarPow, uSparkle;
uniform vec3 uMoonDir, uMoonCol, uFogCol, uFogHigh, uFogWarm, uTreeCol, uAurora, uSnowTint;
uniform vec3 uFlashPos[4]; uniform vec3 uFlashCol[4];
uniform vec4 uWave[3]; uniform vec3 uWaveCol[3]; uniform vec4 uPtr; uniform vec3 uPtrCol; uniform float uParty, uBeat; uniform vec4 uDance; uniform vec4 uEq[4]; uniform float uDisco, uShake;
uniform sampler2D uLightMap, uLightDir, uNoise;
uniform vec3 uPal[3];
/* Not a rainbow: a walk through the three colours of the current act. */
vec3 hue(float h){ float k = fract(h)*3.; vec3 a = k<1.?uPal[0]:k<2.?uPal[1]:uPal[2], b = k<1.?uPal[1]:k<2.?uPal[2]:uPal[0]; return mix(a,b,smoothstep(.25,.75,fract(k))); }
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 hash31(float p){ vec3 p3 = fract(vec3(p)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x*c+v.y*s, v.y*c-v.x*s); }
float eqAt(float i){ i = clamp(i,0.,15.); vec4 v = i<4.?uEq[0]:i<8.?uEq[1]:i<12.?uEq[2]:uEq[3]; float k = mod(floor(i),4.); return k<.5?v.x:k<1.5?v.y:k<2.5?v.z:v.w; }
/* Anything with a footprint can dance: it lands on the beat, squashes, stretches, sways, and floats when gravity is off. */
vec3 propDance(vec3 p, vec3 o){
  float A = uDance.x, Z = uDance.z; if(A+Z<.002) return p;
  float r = length(o.xz), h = hash21(o.xz*.37+3.1), b = uDance.y-r*.0035, f = fract(b), hop = 4.*f*(1.-f); vec3 q = p-o;
  float sq = A*(.17*hop-.21*exp(-f*7.)); q.y *= 1.+sq; q.xz *= 1.-sq*.45;
  q.xz = rot2(q.xz, A*.11*sin(b*1.5708+h*6.28)+Z*((h-.5)*1.6+uTime*(fract(h*5.7)-.5)*.16));
  q.x += A*.085*sin((b+floor(h*2.))*3.14159)*q.y;
  float t1 = Z*((fract(h*7.3)-.5)*.85+.07*sin(uTime*.8+h*30.)), t2 = Z*((fract(h*13.7)-.5)*.7+.06*cos(uTime*.7+h*20.)); q.y -= Z*3.; q.xy = rot2(q.xy,t1); q.zy = rot2(q.zy,t2); q.y += Z*3.;
  q.y += A*hop*.85+Z*(6.+27.*fract(h*3.9)+1.6*sin(uTime*.9+h*20.));
  return o+q;
}
/* The tree shakes its hips, and it can fly. */
vec3 treeDance(vec3 p){
  float A = uDance.x; if(A+uDance.w+uShake<.002) return p;
  float b = uDance.y, f = fract(b), hop = 4.*f*(1.-f), u = max(p.y,0.)/44.;
  p.xz = rot2(p.xz, A*.42*u*sin(b*1.5708-u*2.2));
  p.x += A*2.7*pow(u,1.35)*sin(b*3.14159-u*2.6); p.z += A*.9*u*u*cos(b*1.5708);
  p.y *= 1.+A*(.045*hop-.055*exp(-f*7.)); p.xz *= 1.-A*(.03*hop-.05*exp(-f*7.));
  p.xz += uShake*vec2(sin(uTime*47.),cos(uTime*53.))*(.12+.2*u); p.y += uDance.w; return p;
}
vec3 windOffset(vec3 p){
  float a = uWind*(.35+.65*smoothstep(0.,40.,p.y))+uDance.x*(1.2+3.*smoothstep(0.,14.,p.y))*sin(uDance.y*3.14159+p.x*.05+p.z*.03)*step(330.,dot(p.xz,p.xz));
  float t = uTime;
  return vec3(sin(t*.7+p.y*.12+p.x*.09)+.5*sin(t*1.9+p.z*.35+p.x*.2),
              .25*sin(t*1.3+p.x*.4+p.z*.3),
              cos(t*.6+p.y*.1+p.z*.08)+.5*sin(t*1.7+p.x*.33)) * a * .085;
}
/* Warm light arriving at a point: baked village lamps + tree + star + fireworks. */
vec3 worldLight(vec3 p, vec3 n){
  vec3 e = vec3(0.);
  vec2 uv = p.xz/FIELD+.5;
  vec2 b = abs(uv-.5);
  if(max(b.x,b.y)<.5){
    vec3 L = textureLod(uLightMap, uv+n.xz*(.55/FIELD), 0.).rgb;
    vec4 D = textureLod(uLightDir, uv, 0.);
    float h = D.z*20.;
    vec3 dir = normalize(vec3(D.x, clamp((h-p.y)*.35,-.9,1.4), D.y)+1e-4);
    float nd = clamp(dot(n,dir)*.62+.38,0.,1.);
    e += L*nd*exp(-max(p.y-h,0.)*.2)*uVillage;
  }
  float top = mix(3.,36.,uTreeLit);
  vec3 td = vec3(0.,clamp(p.y+4.-uDance.w,3.,top)+uDance.w,0.)-p; float d2 = dot(td,td);
  td *= inversesqrt(d2+1e-3);
  e += uTreeCol*uTreePow*uTreeLit*(clamp(dot(n,td)*.6+.4,0.,1.))*2.1/(1.+d2*.0042+d2*d2*1.1e-6);
  vec3 sd = vec3(0.,44.5+uDance.w,0.)-p; float s2 = dot(sd,sd);
  e += vec3(1.,.82,.52)*uStarPow*clamp(dot(n,sd*inversesqrt(s2))*.6+.4,0.,1.)*1.1/(1.+s2*.0011);
  if(uFlashOn>.5) for(int i=0;i<4;i++){
    vec3 fd = uFlashPos[i]-p; float f2 = dot(fd,fd);
    e += uFlashCol[i]*clamp(dot(n,fd*inversesqrt(f2))*.6+.4,0.,1.)*22000./(9000.+f2);
  }
  e += uAurora*(.45+.55*n.y);
  for(int i=0;i<3;i++) if(uWave[i].w>.001){ float d = length(p.xz-uWave[i].xy)-uWave[i].z; float g = exp(-d*d*.035)*1.5+step(d,0.)*exp(min(d,0.)*.045)*.5; e += uWaveCol[i]*uWave[i].w*g*(.55+.45*n.y); }
  if(uPtr.w>.001){ vec3 pd = uPtr.xyz-p; float q = dot(pd,pd); e += uPtrCol*uPtr.w*clamp(dot(n,pd*inversesqrt(q+.01))*.6+.4,0.,1.)/(1.+q*.022); }
  if(uParty>.001){ float r = length(p.xz), a = atan(p.x,p.z); vec3 c = hue(a*.318+r*.0075-uTime*.16); e = mix(e, e*(.35+.9*c), uParty*.55)+c*uParty*(.08+.80*uBeat)*exp(-r*r/20000.)*(.5+.5*n.y); }
  if(uDisco>.001&&uDance.y>15.9){ vec2 q = p.xz-vec2(0.,72.); float k = exp(-dot(q,q)/1100.)*min(1.,uDisco*1.4); e = mix(e,vec3(dot(e,vec3(.34))),k*.55)+vec3(1.,.95,.88)*k*(1.05+.35*uBeat)*clamp(dot(n,vec3(-.28,.34,.90)),0.,1.); } // follow spots on the stage
  if(uDisco>.001){ // mirror-ball spots sweep over snow, roofs and faces
    vec2 q = rot2(p.xz+p.y*vec2(.7,.5),uTime*.13)*.088; vec2 id = floor(q), c = fract(q)-.5; float k = hash21(id+7.); vec2 q2 = rot2(p.xz-p.y*vec2(.4,.8),-uTime*.09)*.052; float k2 = hash21(floor(q2)+31.);
    e += (hue(k+uTime*.06)*smoothstep(.24,.13,length(c))*step(.50,k)*.95+hue(k2)*smoothstep(.20,.06,length(fract(q2)-.5))*step(.55,k2)*.7)*uDisco*(.6+.9*uBeat); }
  return e;
}
vec3 fogColor(vec3 rd){
  float up = clamp(rd.y*3.2,0.,1.);
  vec3 c = mix(uFogCol,uFogHigh,up);
  float m = max(dot(rd,uMoonDir),0.);
  return c + uMoonCol*(.10*pow(m,6.)+.05*pow(m,40.));
}
vec3 applyFog(vec3 c, vec3 wp, vec3 cam){
  vec3 v = wp-cam; float d = length(v); vec3 rd = v/max(d,1e-3);
  float k = rd.y/uFogH; float dk = d*k;
  float path = abs(dk)>1e-3 ? (1.-exp(-dk))/k : d;
  float od = uFogDen*exp(-max(cam.y,0.)/uFogH)*path + d*uFogDen*.14;
  float f = 1.-exp(-od);
  float r = length(wp.xz);
  vec3 warm = uFogWarm*uVillage*exp(-r*r/36000.)*exp(-max(wp.y,0.)/38.)*smoothstep(20.,150.,d)*mix(1.,.3,smoothstep(20.,110.,cam.y));
  return mix(c, fogColor(rd), f) + warm*(1.-f*.6);
}
`;

export interface PatchOptions {
  /** 0..1 amount of snow settling on upward faces */
  snow?: number;
  /** geometry carries aDry: 0 keeps sheltered things free of snow */
  dry?: boolean;
  /** Extra GLSL */
  vertexPars?: string;
  vertexMain?: string;   // may edit `transformed` (local space)
  vertexWorld?: string;  // may edit `vWP` (world space); position is recomputed from it
  fragmentPars?: string;
  diffuse?: string;      // may edit `diffuseColor`
  rough?: string;        // may edit `roughnessFactor`
  normal?: string;       // may edit `normal` (view space)
  emissive?: string;     // may edit `totalEmissiveRadiance`
  light?: string;        // may edit `wl` (world light) – irradiance
  final?: string;        // may edit `outgoingLight`
  uniforms?: Record<string, THREE.IUniform>;
  key?: string;
  fog?: boolean;
  /** Part of the big tree: it dances and flies with it. */
  tree?: boolean;
  /** Extra GLSL that may edit `objectNormal`. */
  vertexNormal?: string;
}

/** Give a standard material the shared world lighting, snow cover and atmosphere. */
export function patch<T extends THREE.MeshStandardMaterial>(m: T, o: PatchOptions = {}): T {
  const key = 'w' + (o.dry ? 'd' : '') + (o.key ?? '') + (o.snow ?? 0) + (o.fog === false ? 'n' : '') + (o.tree ? 'T' : '');
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms ?? {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${o.dry ? 'attribute vec4 aDry; varying float vDry;' : ''}\n${GLSL_COMMON}\n${o.vertexPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vertexNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.dry ? 'vDry = aDry.x;' : ''}\n${o.vertexMain ?? ''}`)
      .replace('#include <project_vertex>', /* glsl */ `
        vec4 mvPosition = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix*mvPosition;
        #endif
        vWP = (modelMatrix*mvPosition).xyz;
        ${o.vertexWorld ?? ''}
        ${o.tree ? 'vWP = treeDance(vWP);' : ''}${o.dry ? 'if(abs(aDry.y)+abs(aDry.z)>.5) vWP = propDance(vWP,vec3(aDry.y,aDry.w,aDry.z)/64.);' : ''}
        mvPosition = viewMatrix*vec4(vWP,1.);
        gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${o.dry ? 'varying float vDry;' : ''}\n${GLSL_COMMON}\n${o.fragmentPars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.diffuse ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough ?? ''}`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        ${o.normal ?? ''}
        vec3 wN = normalize(inverseTransformDirection(normal, viewMatrix));
        float snowAmt = 0.;
        ${o.snow ? /* glsl */ `
        { float sn = texture2D(uNoise, vWP.xz*.21+vWP.y*.07).r*.6+texture2D(uNoise, vWP.xz*.9).g*.4;
          float gy = inverseTransformDirection(nonPerturbedNormal,viewMatrix).y; snowAmt = smoothstep(.45,.8,mix(wN.y,gy,.82)+(sn-.5)*.7)*${(o.snow).toFixed(2)}${o.dry ? '*vDry' : ''};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.9,.97)*uSnowTint, snowAmt);
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.snow ? 'roughnessFactor = mix(roughnessFactor,.85,snowAmt); metalnessFactor *= 1.-snowAmt;' : ''}\n${o.emissive ?? ''}`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        { vec3 wl = worldLight(vWP, wN);
          ${o.light ?? ''}
          reflectedLight.indirectDiffuse += wl*material.diffuseColor*RECIPROCAL_PI*3.;
          vec3 hv = normalize(cameraPosition-vWP);
          vec3 tdir = normalize(vec3(0.,18.,0.)-vWP);
          float sp = pow(max(dot(wN,normalize(hv+tdir)),0.), mix(180.,6.,material.roughness));
          reflectedLight.directSpecular += wl*material.specularColor*sp*mix(5.,.35,material.roughness);
        }`)
      .replace('#include <opaque_fragment>', `${o.final ?? ''}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', o.fog === false ? '' : 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWP, cameraPosition);');
  };
  return m;
}

/** ShaderMaterial with the shared uniforms and GLSL helpers already attached. */
export function shader(p: THREE.ShaderMaterialParameters & { vertexShader: string; fragmentShader: string }): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ ...p, uniforms: {} });
  Object.assign(m.uniforms, U, p.uniforms ?? {});
  m.vertexShader = GLSL_COMMON + p.vertexShader;
  m.fragmentShader = GLSL_COMMON + p.fragmentShader;
  return m;
}

/** The same moves on the CPU, for the few objects that ride on the tree. */
export function treeDance(p: THREE.Vector3) {
  const { x: A, y: b, w } = U.uDance.value, sh = U.uShake.value, T = U.uTime.value, f = b - Math.floor(b), hop = 4 * f * (1 - f), u = Math.max(p.y, 0) / 44, a = A * 0.42 * u * Math.sin(b * 1.5708 - u * 2.2), c = Math.cos(a), s = Math.sin(a), x = p.x, z = p.z;
  p.x = x * c + z * s; p.z = z * c - x * s; p.x += A * 2.7 * Math.pow(u, 1.35) * Math.sin(b * Math.PI - u * 2.6); p.z += A * 0.9 * u * u * Math.cos(b * 1.5708); p.y *= 1 + A * (0.045 * hop - 0.055 * Math.exp(-f * 7)); p.x += sh * Math.sin(T * 47) * (0.12 + 0.2 * u); p.z += sh * Math.cos(T * 53) * (0.12 + 0.2 * u); p.y += w; return p;
}
