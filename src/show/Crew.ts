import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng';
import { patch } from '../core/shared';
import type { Envs } from '../world/Env';
import { ICE_Y } from '../world/Layout';

type P3 = [number, number, number];
/** Parts: 0 body, 1 head, 2 left arm, 3 right arm, 4 left leg, 5 right leg. */
export class Doll {
  l: THREE.BufferGeometry[] = []; part = 0; piv: P3 = [0, 0, 0];
  on(part: number, piv: P3) { this.part = part; this.piv = piv; return this; }
  add(g: THREE.BufferGeometry, c: number, p: P3, s: P3 | number = 1, r: P3 = [0, 0, 0], k = 1) {
    g = g.index ? g.toNonIndexed() : g.clone(); const q = Array.isArray(s) ? s : [s, s, s]; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(q[0], q[1], q[2]))); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 4), C = new THREE.Color(c); for (let i = 0; i < n; i++) { a.set([C.r * k, C.g * k, C.b * k], i * 3); b.set([...this.piv, this.part], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aLimb', new THREE.BufferAttribute(b, 4)); this.l.push(g); return this;
  }
  ball(c: number, r: P3 | number, p: P3, rot?: P3, k = 1) { return this.add(BALL, c, p, r, rot, k); }
  cap(c: number, R: number, L: number, p: P3, rot?: P3) { return this.add(new THREE.CapsuleGeometry(R, L, 3, 10), c, p, 1, rot); }
  ring(c: number, R: number, t: number, p: P3, rot?: P3, s: P3 | number = 1) { return this.add(new THREE.TorusGeometry(R, t, 6, 18), c, p, s, rot); }
  box(c: number, s: P3, p: P3, rot?: P3, k = 1) { return this.add(BOX, c, p, s, rot, k); }
  /** Glow stick; its colour is chosen per dancer. */
  stick(p: P3, rot?: P3) { const g = new THREE.CapsuleGeometry(0.045, 0.62, 2, 7); return this.add(g, 0xffffff, p, 1, rot, 9); }
  shades(y: number, z: number, w = 1) { this.box(0x08080c, [0.62 * w, 0.055, 0.05], [0, y + 0.075, z]); for (const s of [-1, 1]) this.box(0x0b0b12, [0.27 * w, 0.19, 0.06], [s * 0.17 * w, y, z + 0.01]).box(0x59d8ff, [0.09 * w, 0.03, 0.012], [s * 0.17 * w + 0.05, y + 0.045, z + 0.045], [0, 0, 0.5], 2.2); return this; }
  build() { return mergeGeometries(this.l)!; }
}
const BALL = new THREE.SphereGeometry(1, 16, 11), BOX = new THREE.BoxGeometry(1, 1, 1);

export function ginger() { const d = new Doll(), B = 0xb0622a, W = 0xfff4e2;
  d.on(0, [0, 0, 0]).ball(B, [0.46, 0.52, 0.27], [0, 0.88, 0]); for (const [y, c] of [[1.12, 0xe0202e], [0.9, 0x2fae5a], [0.68, 0xe0202e]] as const) d.ball(c, 0.07, [0, y, 0.26], undefined, 1.2);
  d.on(1, [0, 1.3, 0]).ball(B, [0.56, 0.52, 0.3], [0, 1.72, 0]).ring(W, 0.2, 0.028, [0, 1.62, 0.27], [0.15, 0, 0], [1.1, 0.7, 1]).ball(B, [0.28, 0.12, 0.1], [0, 1.73, 0.25]); for (const s of [-1, 1]) d.ball(W, 0.11, [s * 0.19, 1.84, 0.25]).ball(0x120804, 0.06, [s * 0.18, 1.84, 0.34]).ball(0xff8a9a, [0.07, 0.05, 0.03], [s * 0.36, 1.66, 0.24]); for (let i = 0; i < 7; i++) d.ball(W, 0.045, [(i - 3) * 0.13, 2.1 - Math.abs(i - 3) * 0.05 + (i % 2) * 0.05, 0.19]);
  d.on(0, [0, 0, 0]); for (const s of [-1, 1]) d.ball(0xe0202e, [0.17, 0.11, 0.08], [s * 0.15, 1.3, 0.27], [0, 0, s * 0.35]); d.ball(0xffd84a, 0.07, [0, 1.3, 0.31]);
  for (const s of [-1, 1]) { d.on(s < 0 ? 2 : 3, [s * 0.4, 1.18, 0]).cap(B, 0.15, 0.42, [s * 0.47, 0.88, 0], [0, 0, s * 0.14]).ring(W, 0.155, 0.03, [s * 0.5, 0.72, 0], [Math.PI / 2, 0, 0]).stick([s * 0.53, 0.4, 0.05], [0, 0, s * 0.1]); d.on(s < 0 ? 4 : 5, [s * 0.2, 0.55, 0]).cap(B, 0.17, 0.34, [s * 0.22, 0.26, 0]).ring(W, 0.175, 0.03, [s * 0.22, 0.14, 0], [Math.PI / 2, 0, 0]); } return d.build(); }
export function penguin() { const d = new Doll(), K = 0x1b2550, W = 0xf6f3ee, O = 0xff9a1f;
  d.on(0, [0, 0, 0]).ball(K, [0.52, 0.72, 0.48], [0, 0.82, 0]).ball(W, [0.4, 0.6, 0.3], [0, 0.76, 0.24]); d.on(1, [0, 1.35, 0]).ball(K, 0.44, [0, 1.68, 0]); for (const s of [-1, 1]) d.ball(W, [0.2, 0.24, 0.16], [s * 0.15, 1.7, 0.29]).ball(0x05060c, 0.075, [s * 0.14, 1.74, 0.43]).ball(0xffffff, 0.025, [s * 0.12, 1.77, 0.5], undefined, 1.4).ball(0xff8a9a, [0.08, 0.05, 0.03], [s * 0.3, 1.58, 0.33]);
  d.add(new THREE.ConeGeometry(0.13, 0.28, 10), O, [0, 1.6, 0.53], 1, [Math.PI / 2, 0, 0]); d.ball(0xe0202e, [0.45, 0.3, 0.45], [0, 1.96, -0.02]).ring(W, 0.41, 0.075, [0, 1.92, -0.02], [Math.PI / 2, 0, 0]).ball(W, 0.13, [0, 2.3, -0.02]);
  d.on(0, [0, 0, 0]).ring(0x21c07a, 0.39, 0.1, [0, 1.32, 0], [Math.PI / 2, 0, 0]).box(0x21c07a, [0.2, 0.55, 0.08], [0.2, 1.05, 0.47], [-0.1, 0, 0.1]);
  for (const s of [-1, 1]) { d.on(s < 0 ? 2 : 3, [s * 0.44, 1.2, 0]).ball(K, [0.11, 0.42, 0.24], [s * 0.55, 0.88, 0], [0, 0, s * 0.18]).stick([s * 0.62, 0.42, 0.05]); d.on(s < 0 ? 4 : 5, [s * 0.2, 0.3, 0]).ball(O, [0.2, 0.09, 0.3], [s * 0.22, 0.07, 0.14]).cap(O, 0.07, 0.12, [s * 0.22, 0.18, 0]); } return d.build(); }
export function santa() { const d = new Doll(), R = 0xe01c2c, W = 0xfffaf0, S = 0xffc9a0;
  d.on(0, [0, 0, 0]).ball(R, [0.6, 0.6, 0.52], [0, 0.92, 0]).ring(0x0c0c10, 0.565, 0.085, [0, 0.82, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1]).box(0xffcf4a, [0.26, 0.2, 0.08], [0, 0.82, 0.56], undefined, 1.3).ring(W, 0.5, 0.08, [0, 0.5, 0], [Math.PI / 2, 0, 0], [1, 0.88, 1]).box(W, [0.13, 0.62, 0.06], [0, 1.15, 0.47], [-0.32, 0, 0]);
  d.on(1, [0, 1.42, 0]).ball(S, 0.38, [0, 1.72, 0]).ball(W, [0.42, 0.44, 0.26], [0, 1.48, 0.2]).ball(W, [0.2, 0.09, 0.1], [-0.13, 1.63, 0.42], [0, 0, 0.3]).ball(W, [0.2, 0.09, 0.1], [0.13, 1.63, 0.42], [0, 0, -0.3]).ball(0xff8f7a, 0.09, [0, 1.71, 0.4]).ring(W, 0.37, 0.09, [0, 1.98, 0], [Math.PI / 2, 0, 0]).add(new THREE.ConeGeometry(0.36, 0.62, 14), R, [0.05, 2.28, -0.04], 1, [-0.12, 0, -0.22]).ball(W, 0.13, [0.24, 2.58, -0.08]).shades(1.82, 0.36, 1.02);
  for (const s of [-1, 1]) { d.on(s < 0 ? 2 : 3, [s * 0.5, 1.26, 0]).cap(R, 0.17, 0.38, [s * 0.6, 0.98, 0], [0, 0, s * 0.18]).ring(W, 0.16, 0.06, [s * 0.65, 0.76, 0], [Math.PI / 2, 0, 0]).ball(0x1f8a4c, 0.16, [s * 0.67, 0.62, 0]).stick([s * 0.69, 0.3, 0.05]); d.on(s < 0 ? 4 : 5, [s * 0.24, 0.48, 0]).cap(R, 0.19, 0.12, [s * 0.25, 0.34, 0]).cap(0x101014, 0.19, 0.1, [s * 0.25, 0.17, 0.02]).ball(0x101014, [0.19, 0.12, 0.28], [s * 0.25, 0.08, 0.1]); } return d.build(); }
export function deer() { const d = new Doll(), B = 0x9a5f34, L = 0xe8c79a, A = 0x5e3a1f;
  d.on(0, [0, 0, 0]).ball(B, [0.46, 0.6, 0.42], [0, 0.86, 0]).ball(L, [0.32, 0.46, 0.24], [0, 0.8, 0.24]).ring(0x2a6de0, 0.34, 0.1, [0, 1.33, 0], [Math.PI / 2, 0, 0]).box(0x2a6de0, [0.19, 0.5, 0.08], [-0.2, 1.08, 0.4], [-0.1, 0, -0.1]);
  d.on(1, [0, 1.35, 0]).ball(B, [0.42, 0.44, 0.4], [0, 1.72, 0]).ball(L, [0.29, 0.22, 0.27], [0, 1.58, 0.31]).ball(0xff2222, 0.12, [0, 1.68, 0.57], undefined, 4).ring(0x6a2e14, 0.11, 0.018, [0, 1.52, 0.53], [0.3, 0, 0], [1.2, 0.6, 1]).shades(1.86, 0.36, 1.05); for (const s of [-1, 1]) { d.ball(B, [0.19, 0.09, 0.07], [s * 0.52, 1.86, 0], [0, 0, s * 0.35]); const br = (a: P3, b: P3, w: number) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = v.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); d.cap(A, w, l, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z]); }; br([s * 0.16, 2.08, 0], [s * 0.38, 2.4, 0], 0.05); br([s * 0.38, 2.4, 0], [s * 0.36, 2.72, 0], 0.045); br([s * 0.38, 2.4, 0], [s * 0.64, 2.56, 0], 0.04); br([s * 0.27, 2.24, 0], [s * 0.14, 2.46, 0.04], 0.035); }
  for (const s of [-1, 1]) { d.on(s < 0 ? 2 : 3, [s * 0.38, 1.2, 0]).cap(B, 0.13, 0.44, [s * 0.47, 0.88, 0], [0, 0, s * 0.16]).ball(A, 0.13, [s * 0.53, 0.58, 0]).stick([s * 0.55, 0.28, 0.05]); d.on(s < 0 ? 4 : 5, [s * 0.2, 0.5, 0]).cap(B, 0.15, 0.3, [s * 0.22, 0.3, 0]).cap(A, 0.15, 0.06, [s * 0.22, 0.12, 0.02]); } return d.build(); }
export function giftbot() { const d = new Doll(), P = 0x8a3cff, Y = 0xffd23a;
  d.on(0, [0, 0, 0]).box(P, [1.1, 1.0, 1.0], [0, 1.0, 0]).box(Y, [0.2, 1.02, 1.03], [0, 1.0, 0]).box(Y, [1.13, 1.02, 0.18], [0, 1.0, 0]); d.on(1, [0, 1.5, 0]).box(P, [1.22, 0.26, 1.12], [0, 1.6, 0], undefined, 1.15).box(Y, [0.2, 0.28, 1.15], [0, 1.6, 0]); for (const s of [-1, 1]) d.ring(Y, 0.24, 0.09, [s * 0.27, 1.9, 0], [0, 0, s * 0.5], [1.25, 0.85, 1.3]); d.ball(Y, 0.13, [0, 1.8, 0]);
  d.on(0, [0, 0, 0]); for (const s of [-1, 1]) d.ball(0xffffff, [0.17, 0.2, 0.08], [s * 0.25, 1.16, 0.52]).ball(0x08060f, 0.085, [s * 0.23, 1.15, 0.6]).ball(0xff8ab0, [0.1, 0.06, 0.03], [s * 0.42, 0.93, 0.52]); d.ball(0x3a0a28, [0.2, 0.13, 0.05], [0, 0.86, 0.53]).ball(0xff4a6a, [0.12, 0.06, 0.04], [0, 0.8, 0.56]);
  for (const s of [-1, 1]) { d.on(s < 0 ? 2 : 3, [s * 0.55, 1.15, 0]).cap(0xffffff, 0.08, 0.42, [s * 0.66, 0.88, 0], [0, 0, s * 0.25]).ball(Y, 0.15, [s * 0.73, 0.6, 0]).stick([s * 0.76, 0.28, 0.05]); d.on(s < 0 ? 4 : 5, [s * 0.27, 0.52, 0]).cap(0xffffff, 0.09, 0.3, [s * 0.28, 0.32, 0]).ball(0xe0202e, [0.17, 0.12, 0.26], [s * 0.28, 0.1, 0.08]); } return d.build(); }

/** Moves are shared by all; each dancer has its own timing, height and glow stick colour. */
const MOVES = /* glsl */ `attribute vec4 aLimb; attribute vec4 aDan; uniform float uMove;
  mat3 mX(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); } mat3 mY(float a){ float c=cos(a),s=sin(a); return mat3(c,0.,-s,0.,1.,0.,s,0.,c); } mat3 mZ(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
  void moves(out mat3 J, out mat3 B, out vec3 O, out float sq){
    float A = uDance.x, b = uDance.y+aDan.x*.10, f = fract(b), s = sin(b*3.14159), hop = 4.*f*(1.-f), pt = aLimb.w, m = mod(uMove+aDan.y,7.);
    float r = .25, l = .25, lr = 0., ll = 0., hr = .16*s, hp = .10*hop, lean = .07*s, yaw = 0., j = .30*hop, sx = 0.;
    if(m<1.){ r = 1.3+1.0*s; l = 1.3-1.0*s; lr = .5*max(s,0.); ll = .5*max(-s,0.); }
    else if(m<2.){ r = 2.65+.35*sin(b*6.28318); l = 2.65-.35*sin(b*6.28318+1.); lean = .13*s; }
    else if(m<3.){ float k = b*.25; yaw = 6.28318*(floor(k)+smoothstep(.25,.75,fract(k))); r = l = 1.55+.25*sin(b*6.28318); }
    else if(m<4.){ sx = .55*s; lean = -.20*s; r = 1.5+1.2*s; l = 1.5-1.2*s; hr = -.3*s; }
    else if(m<5.){ j = .85*hop; r = l = .5+2.4*hop; lr = -.55*hop; ll = .55*hop; }
    else if(m<6.){ float q = floor(b*2.); r = 3.*hash11(q+aDan.x*3.); l = 3.*hash11(q+9.+aDan.x*3.); yaw = .7*(hash11(q+4.)-.5); hr = .5*(hash11(q+6.)-.5); j = .08*hop; }
    else { r = l = 2.2+.7*sin(b*3.14159-aDan.w*.35); lean = .10*sin(b*3.14159-aDan.w*.35); }
    r = mix(.12,r,A); l = mix(.12,l,A); yaw *= A; j *= A; sx *= A; lean *= A; hr *= A; hp *= A; lr *= A; ll *= A;
    J = mat3(1.); if(pt>.5&&pt<1.5) J = mZ(hr)*mX(hp); else if(pt<2.5&&pt>1.5) J = mZ(-l); else if(pt<3.5&&pt>2.5) J = mZ(r); else if(pt<4.5&&pt>3.5) J = mX(-ll); else if(pt>4.5) J = mX(-lr);
    B = mY(yaw)*mZ(lean); float Z = uDance.z; B = mY(Z*uTime*.5*(aDan.x-.5))*mX(Z*(.7*sin(uTime*.6+aDan.x*30.)))*B; O = vec3(sx,j*1.1+Z*(1.5+5.5*fract(aDan.x*7.7)+.4*sin(uTime+aDan.x*20.)),0.); sq = 1.+A*(.10*hop-.15*exp(-f*8.)); }`;

/** Gingerbread, penguins, Santas, reindeer and a very excited present. */
export class Crew {
  group = new THREE.Group(); move = { value: 0 }; heroes: THREE.Vector3[] = [];
  constructor(env: Envs, q = 1) {
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, envMap: env.ornament, envMapIntensity: 0.45 }), { key: 'crew', uniforms: { uMove: this.move }, vertexPars: MOVES + ' varying float vSt;',
      vertexNormal: 'mat3 jJ, jB; vec3 jO; float jS; moves(jJ,jB,jO,jS); objectNormal = jB*(jJ*objectNormal);', vertexMain: 'transformed = aLimb.xyz+jJ*(transformed-aLimb.xyz); transformed.y *= jS; transformed.xz *= 1.-(jS-1.)*.6; transformed = jB*transformed+jO; vSt = aDan.z;',
      fragmentPars: 'varying float vSt;', diffuse: 'float stk = step(5.,vColor.r)*step(5.,vColor.g)*step(5.,vColor.b); diffuseColor.rgb = min(diffuseColor.rgb,vec3(1.))*(1.-stk);', emissive: 'totalEmissiveRadiance += stk>.5 ? hue(vSt+uTime*.04)*(1.6+1.6*uBeat) : max(vColor.rgb-1.,0.)*.9;', light: 'wl *= 1.15;', final: 'outgoingLight += diffuseColor.rgb*(.10+pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.)*(.5+uDisco*.5))*(uMoonCol*.7+vec3(.12,.12,.18));' });
    const r = new Rng(2026), geos = [ginger(), penguin(), santa(), deer(), giftbot()], spots: { x: number; z: number; s: number }[][] = geos.map(() => []);
    [[-13.5, 86], [13.5, 86], [-21.5, 84.5], [21.5, 84.5], [-29, 82]].forEach(([x, z], i) => { spots[[2, 3, 0, 1, 4][i]].push({ x, z, s: 2.15 }); this.heroes.push(new THREE.Vector3(x, 0, z)); }); spots[4].push({ x: 29, z: 82, s: 2.15 });
    let k = 0; const rows = q > 0.7 ? 7 : q > 0.45 ? 5 : 3; for (let j = 0; j < rows; j++) { const n = 9 + j * 2; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, x = u * (26 + j * 4.4) + r.range(-0.9, 0.9), z = 92.5 + j * 5.2 + u * u * -7 + r.range(-0.8, 0.8); if (Math.abs(x) < 4.6) continue; spots[k++ % 5].push({ x, z, s: r.range(1.35, 1.75) }); } }
    const o = new THREE.Object3D(); geos.forEach((g, i) => { const S = spots[i], m = new THREE.InstancedMesh(g, mat, S.length), a = new Float32Array(S.length * 4); S.forEach((p, j) => { o.position.set(p.x, ICE_Y, p.z); o.rotation.y = -Math.atan2(p.x, 150 - p.z) * 0.7 + r.range(-0.18, 0.18); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(j, o.matrix); a.set([r.next(), p.s > 2 ? 0 : r.chance(0.3) ? r.int(0, 6) : 0, r.next(), p.x * 0.2], j * 4); }); g.setAttribute('aDan', new THREE.InstancedBufferAttribute(a, 4)); m.frustumCulled = false; m.receiveShadow = false; m.name = 'crew'; this.group.add(m); });
    this.group.visible = false;
  }
}
