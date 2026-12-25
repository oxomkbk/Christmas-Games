import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shader } from '../core/shared';
import { Stretch } from '../world/Detail';
import { RU } from './Track';

export type V3 = [number, number, number];
/** What a part is made of. */
export const M = { candy: 0, glow: 1, swirl: 2, stripe: 3, wedge: 4, ice: 5, sugar: 6, metal: 7, fluff: 8, bands: 9, face: 10 } as const;
/** How a part moves, always in time. */
export const A = { none: 0, spinZ: 1, spinY: 2, nod: 3, drop: 4, blink: 5, wave: 6, swing: 7, flap: 8, spring: 9, stamp: 10 } as const;
const BALL = new THREE.SphereGeometry(1, 18, 12), BOX = new THREE.BoxGeometry(1, 1, 1), LOW = new THREE.SphereGeometry(1, 9, 7);

/** Builds one toy out of simple solids. Set the stuff and the motion, then add parts. */
export class Toy {
  private l: THREE.BufferGeometry[] = []; private mat: [number, number] = [0, 1]; private an: V3 = [0, 0, 0]; private pv: V3 = [0, 0, 0];
  of(mat: number, freq = 1) { this.mat = [mat, freq]; return this; }
  moves(kind: number, a = 0, b = 0, pivot: V3 = [0, 0, 0]) { this.an = [kind, a, b]; this.pv = pivot; return this; }
  still() { return this.moves(0); }
  add(g0: THREE.BufferGeometry, c: number, p: V3 = [0, 0, 0], s: V3 | number = 1, r: V3 = [0, 0, 0], k = 1) {
    const g = g0.clone(); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const q = Array.isArray(s) ? s : [s, s, s]; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(q[0], q[1], q[2])));
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); const n = g.attributes.position.count, C = new THREE.Color(c), a = new Float32Array(n * 3), m = new Float32Array(n * 2), v = new Float32Array(n * 3), w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set([C.r * k, C.g * k, C.b * k], i * 3); m.set(this.mat, i * 2); v.set(this.an, i * 3); w.set(this.pv, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 2)); g.setAttribute('aN', new THREE.BufferAttribute(v, 3)); g.setAttribute('aP', new THREE.BufferAttribute(w, 3)); this.l.push(g); return this;
  }
  ball(c: number, r: V3 | number, p: V3, rot?: V3, k = 1) { return this.add(BALL, c, p, r, rot, k); }
  dot(c: number, r: V3 | number, p: V3, rot?: V3, k = 1) { return this.add(LOW, c, p, r, rot, k); }
  box(c: number, s: V3, p: V3, rot?: V3, k = 1) { return this.add(BOX, c, p, s, rot, k); }
  cyl(c: number, r0: number, r1: number, h: number, p: V3, rot?: V3, n = 18, k = 1) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), c, p, 1, rot, k); }
  cone(c: number, r: number, h: number, p: V3, rot?: V3, n = 18) { return this.add(new THREE.ConeGeometry(r, h, n), c, p, 1, rot); }
  ring(c: number, R: number, t: number, p: V3, rot?: V3, s: V3 | number = 1, n = 24, k = 1) { return this.add(new THREE.TorusGeometry(R, t, 8, n), c, p, s, rot, k); }
  cap(c: number, r: number, h: number, p: V3, rot?: V3) { return this.add(new THREE.CapsuleGeometry(r, h, 4, 12), c, p, 1, rot); }
  tube(c: number, pts: V3[], r: number, n = 24, k = 1) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 10), c, [0, 0, 0], 1, undefined, k); }
  lathe(c: number, pts: [number, number][], p: V3 = [0, 0, 0], n = 22) { return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), n), c, p); }
  /** Two big eyes, pink cheeks and a smile. Nearly everything out there has one. */
  face(y: number, z: number, s = 1, mood: 'smile' | 'wow' | 'sleep' = 'smile', x0 = 0) {
    const was = [this.mat, this.an, this.pv] as const; this.of(M.face); for (const e of [-1, 1]) { const x = x0 + e * 0.34 * s; if (mood === 'sleep') { this.still().ring(0x1a1030, 0.12 * s, 0.03 * s, [x, y, z], undefined, [1, 0.6, 1], 10); } else { this.moves(A.blink, 0, 0, [x, y, z]); this.dot(0x140c22, [0.13 * s, 0.18 * s, 0.07 * s], [x, y, z]).dot(0xffffff, 0.055 * s, [x + 0.04 * s, y + 0.07 * s, z + 0.055 * s], undefined, 1.5); } this.still().dot(0xff7d9c, [0.12 * s, 0.07 * s, 0.03 * s], [x + e * 0.2 * s, y - 0.2 * s, z - 0.02 * s]); }
    if (mood === 'wow') this.dot(0x5a1030, [0.09 * s, 0.12 * s, 0.05 * s], [x0, y - 0.22 * s, z]); else this.add(new THREE.TorusGeometry(0.13 * s, 0.032 * s, 6, 12, Math.PI), 0x3a1028, [x0, y - 0.14 * s, z + 0.01 * s], 1, [0, 0, Math.PI]); [this.mat, this.an, this.pv] = was; return this;
  }
  build() { return mergeGeometries(this.l)!; }
}

const VERT = /* glsl */ `
attribute vec3 color, aN, aP; attribute vec2 aM; varying vec3 vC, vP, vN2, vL; varying vec2 vM; varying float vR, vG;
#ifndef SOLO
attribute vec4 iA, iQ, iB; uniform float uB;
#else
uniform float uSeed;
#endif
vec3 qr(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
mat3 rX(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); } mat3 rY(float a){ float c=cos(a),s=sin(a); return mat3(c,0.,-s,0.,1.,0.,s,0.,c); } mat3 rZ(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
void main(){
  vec3 p = position, n = normal; vC = color; vM = aM; vL = position-aP;
#ifdef SOLO
  float rnd = uSeed, mode = 2., b = uDance.y;
#else
  float rnd = iB.y, mode = iB.z, b = uDance.y;
#endif
  float f = fract(b), hop = 4.*f*(1.-f), hit = exp(-f*5.), sw = sin(b*3.14159+floor(rnd*2.)*3.14159), tick = floor(b)+1.-pow(1.-min(f*2.2,1.),3.); vR = rnd;
  // the part
  float k = aN.x; if(k>.5){ vec3 q = p-aP; mat3 R = mat3(1.); if(k<1.5) R = rZ(aN.y*(aN.z>.5?tick:uTime)); else if(k<2.5) R = rY(aN.y*(aN.z>.5?tick:uTime)); else if(k<3.5) R = rX(aN.y+aN.z*(.5+.5*sw)); else if(k<4.5) q.y -= aN.y*hit; else if(k<5.5) q.y *= 1.-.9*step(.965,fract(uTime*.31+rnd*7.)); else if(k<6.5) R = rZ(aN.y+aN.z*sw); else if(k<7.5) R = rZ(aN.y*sin(b*3.14159)); else if(k<8.5) R = rZ(aN.y*sin(uTime*11.+rnd*30.)+aN.z); else if(k<9.5) q.y *= 1.+aN.y*(hop-.35); else q.y += aN.y*pow(max(0.,1.-abs(f*2.-.5)),2.)*step(.5,mod(floor(b)+aN.z,2.)); p = aP+R*q; n = R*n; }
#ifdef SOLO
  vec4 w = modelMatrix*vec4(p,1.); vG = 1.; vN2 = mat3(modelMatrix)*n; vP = w.xyz;
#else
  // springs out of nowhere, on a beat
  float t0 = ceil(iB.x-9.-floor(rnd*4.)), g = clamp((uB-t0)/1.1,0.,1.), grow = g<=0.?0.:1.-exp2(-8.*g)*cos(g*10.); vG = g;
  float sq = mode<.5||mode>4.5?.13*hop-.16*hit:.05*hop; p.y *= 1.+sq; p.xz *= 1.-sq*.5; vec3 o = vec3(0.);
  if(mode>.5&&mode<1.5){ mat3 T = rZ(.10*sin(uTime*.9+rnd*40.))*rX(.09*sin(uTime*.7+rnd*30.)); p = T*p; n = T*n; o.y = sin(uTime*1.1+rnd*50.)*.6+hop*.35; } else if(mode>2.5&&mode<3.5){ mat3 T = rY(uTime*(.5+rnd)*(rnd>.5?1.:-1.)); p = T*p; n = T*n; o.y = sin(uTime+rnd*50.)*.6; } else if(mode>3.5&&mode<4.5){ mat3 T = rX(uTime*(.3+rnd*.6)+rnd*20.)*rY(uTime*(.5-rnd)); p = T*p; n = T*n; } else if(mode>4.5) { o.y = hop*1.3; mat3 T = rZ(.10*sw); p = T*p; n = T*n; }
  vP = iA.xyz+(qr(iQ,p*iA.w)+o*min(iA.w,3.))*1.; vP = mix(iA.xyz,vP,grow); vN2 = qr(iQ,n); vec4 w = vec4(vP,1.); if(g<=0.){ gl_Position = vec4(3.); return; }
#endif
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = /* glsl */ `
varying vec3 vC, vP, vN2, vL; varying vec2 vM; varying float vR, vG; uniform float uKeep;
void main(){
  vec3 n = normalize(vN2), v = normalize(cameraPosition-vP), c = vC; float m = floor(vM.x+.5), fr = pow(1.-max(dot(n,v),0.),3.), gloss = 1., emi = 0.;
  if(m==2.){ float r = length(vL.xy), a = atan(vL.y,vL.x); float s = sin(a*vM.y+r*5.5-uTime*.0), w = fwidth(a*vM.y*.3+r*5.5); c = mix(vec3(1.,.95,.88),c,smoothstep(-w,w,s)); }
  else if(m==3.){ float s = sin(vL.y*vM.y+atan(vL.x,vL.z)*1.), w = fwidth(vL.y*vM.y); c = mix(vec3(1.,.95,.88),c,smoothstep(-w,w,s)); }
  else if(m==4.){ float s = sin(atan(vL.x,vL.z)*vM.y); c = mix(vec3(1.,.94,.84),c,smoothstep(-.12,.12,s)); }
  else if(m==9.){ float s = texture2D(uNoise,vec2(vL.y*.05*vM.y+.3,vR)).r+.15*sin(vL.y*vM.y*3.); c = mix(c,c*c*1.6+vec3(.25,.18,.3),smoothstep(.35,.65,s)); }
  float key = dot(n,normalize(vec3(.35,.75,.55))), sky = n.y*.5+.5; vec3 K = vec3(1.,.95,.86), amb = mix(uFogCol*.35+vec3(.16,.13,.22),uFogHigh*.45+vec3(.34,.35,.46),sky);
  float wrap = m==8.?.55:.28; float d = clamp((key+wrap)/(1.+wrap),0.,1.); vec3 col = c*(amb*1.15+K*d*.95);
  vec3 h = normalize(normalize(vec3(.35,.75,.55))+v), r = reflect(-v,n); float sp = pow(max(dot(n,h),0.),70.);
  if(m==5.){ float e = texture2D(uNoise,vP.xz*.03+vP.y*.05).r; col = c*(.35+.5*e)+mix(uFogCol,vec3(.8,.95,1.),.6)*(fr*1.5+.16)+vec3(1.)*pow(max(dot(n,h),0.),30.)*1.1+c*pow(max(dot(-v,n)+1.,0.),3.)*.25; }
  else if(m==7.){ float s = smoothstep(-.15,.55,r.y)*(1.-.55*smoothstep(.55,.62,r.y))+.35*smoothstep(-.4,-.1,-r.y); float br = texture2D(uNoise,vec2(length(vL.xy)*.35,vR)).r; col = c*(.20+.80*s)*(.72+.5*br)*(.75+.35*d)+vec3(1.,.93,.8)*sp*1.8+c*fr*.8; }
  else if(m==8.){ col = c*(.52+.60*d)+c*uPal[1]*.20*(1.-sky)+vec3(1.,.95,.9)*fr*.30; }
  else if(m==6.){ float g = hash21(floor(vL.xy*26.)+floor(vL.z*26.)*7.1); col += c*.18+vec3(1.)*step(.955,g)*(.35+.65*sin(uTime*5.+g*900.))*.8; }
  else if(m==1.){ col = c*(1.0+.55*uBeat)*(.78+.45*d)+vec3(1.,.95,.8)*sp*.5; emi = 1.; }
  else if(m==10.) col = c*(.75+.3*d);
  else col += vec3(1.,.98,.94)*(sp*.75+.10*smoothstep(.35,.9,r.y))+c*.05;
  if(emi<.5) col += mix(uPal[0],uPal[1],.5+.5*n.x)*fr*(.42+.35*uBeat);
  gl_FragColor = vec4(mix(applyFog(col,vP,cameraPosition),col,uKeep+emi*.2),1.);
}`;
const seen = { value: 0.45 };
/** One material for every toy along the track. */
export const toyMat = shader({ uniforms: { ...RU, uKeep: seen }, vertexShader: VERT, fragmentShader: FRAG });
/** The same stuff for toys that are moved by hand. */
export const soloMat = () => { const m = shader({ uniforms: { uSeed: { value: 0.37 }, uKeep: { value: 0.6 } }, vertexShader: VERT, fragmentShader: FRAG }); m.defines = { SOLO: 1 }; return m; };

export interface Put { b: number; p: THREE.Vector3; q: THREE.Quaternion; s: number; /** 0 stands and squashes, 1 floats, 2 rigid, 3 floats and turns, 4 tumbles, 5 marches */ mode: number; r: number }
/** All copies of one toy, in order of beat; only those near the rider are drawn. */
export class Row {
  mesh: THREE.Mesh; private s: Stretch;
  constructor(g0: THREE.BufferGeometry, L: Put[], behind = 2.4, ahead = 13.5) {
    L.sort((a, b) => a.b - b.b); const n = L.length, g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of Object.keys(g0.attributes)) g.setAttribute(k, g0.attributes[k]); const a = new Float32Array(n * 4), q = new Float32Array(n * 4), b = new Float32Array(n * 4); L.forEach((o, i) => { a.set([o.p.x, o.p.y, o.p.z, o.s], i * 4); q.set([o.q.x, o.q.y, o.q.z, o.q.w], i * 4); b.set([o.b, o.r, o.mode, 0], i * 4); });
    const A1 = new THREE.InstancedBufferAttribute(a, 4), Q = new THREE.InstancedBufferAttribute(q, 4), B = new THREE.InstancedBufferAttribute(b, 4); g.setAttribute('iA', A1); g.setAttribute('iQ', Q); g.setAttribute('iB', B); g.instanceCount = n; this.mesh = new THREE.Mesh(g, toyMat); this.mesh.frustumCulled = false; this.mesh.name = 'toy'; this.s = new Stretch(L.map((o) => o.b), [A1, Q, B], (k) => { g.instanceCount = k; this.mesh.visible = k > 0; }, behind, ahead);
  }
  update(b: number) { this.s.update(b); }
}
