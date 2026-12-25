import * as THREE from 'three';
import { Kit } from './Kit';
import { patch, shader, U } from '../core/shared';
import { Rng, TAU } from '../core/rng';
import { TRACK, TRACK_LEN } from './Layout';
import type { Envs } from './Env';
import { softDot } from '../textures/procedural';
import { PX } from './Sky';

const RED = 0x7c0d16, GO = { c: 0xd9a548 }, BK = 0x121316;
function loco(k: Kit) { // nose along +z, length about 9 m
  k.box('paint', 2.3, 0.34, 8.6, 0, 1.25, 0, { c: BK }).box('gold', 2.36, 0.07, 8.62, 0, 1.38, 0, GO); k.cyl('paint', 0.98, 0.98, 5.2, 0, 2.55, 1.1, { rx: Math.PI / 2, c: RED }, 28).cyl('iron', 1.04, 1.04, 0.9, 0, 2.55, 4.0, { rx: Math.PI / 2, c: BK }, 28); for (const z of [-1.2, 0.2, 1.6, 3.0, 3.6]) k.torus('gold', 1.0, 0.055, 0, 2.55, z, GO, 36);
  k.cyl('iron', 0.86, 0.94, 0.14, 0, 2.55, 4.5, { rx: Math.PI / 2, c: 0x1c1d22 }, 28).torus('gold', 0.8, 0.045, 0, 2.55, 4.58, GO, 32).ball('gold', 0.1, 0, 2.55, 4.62, GO, 10); k.cyl('iron', 0.26, 0.34, 1.15, 0, 4.0, 3.9, { c: BK }, 20).cyl('gold', 0.44, 0.3, 0.28, 0, 4.66, 3.9, GO, 20).cyl('gold', 0.42, 0.42, 0.1, 0, 3.5, 3.9, GO, 20);
  k.ball('gold', 0.42, 0, 3.55, 1.9, { ...GO, s: [1, 1.1, 1] }, 18).ball('paint', 0.4, 0, 3.5, 0.4, { c: RED, s: [1, 1, 1] }, 18).torus('gold', 0.4, 0.05, 0, 3.5, 0.4, { rx: Math.PI / 2, ...GO }, 24).cyl('gold', 0.07, 0.07, 0.5, 0.2, 3.8, -0.6, GO, 8).cyl('gold', 0.05, 0.12, 0.3, -0.3, 3.8, -0.6, GO, 10);
  // cab
  k.slab('paint', 2.5, 1.35, 2.3, 0, 1.4, -2.85, { c: RED }); for (const s of [-1, 1]) for (const z of [-3.9, -2.85, -1.8]) k.slab('paint', 0.13, 1.2, 0.15, s * 1.18, 2.7, z, { c: RED }); k.box('glow', 2.0, 0.9, 1.9, 0, 3.2, -2.85, { c: 0xffa040, k: 0.35 }); k.box('paint', 2.95, 0.14, 2.9, 0, 3.98, -2.85, { c: BK }).cyl('paint', 1.5, 1.5, 2.9, 0, 3.2, -2.85, { rx: Math.PI / 2, c: BK, s: undefined }, 24); k.snowTop(2.6, 2.7, 0.35, 0, 4.62, -2.85); for (const s of [-1, 1]) k.box('gold', 0.04, 0.7, 1.5, s * 1.27, 2.0, -2.85, GO).box('paint', 0.05, 0.56, 1.34, s * 1.28, 2.0, -2.85, { c: RED });
  // front: lamp, buffer beam, plough, wreath
  k.cyl('gold', 0.34, 0.34, 0.42, 0, 3.55, 4.35, { rx: Math.PI / 2, ...GO }, 20).ball('glow', 0.27, 0, 3.55, 4.53, { c: 0xfff0c8, k: 9, s: [1, 1, 0.4] }, 14); k.box('paint', 2.5, 0.4, 0.2, 0, 1.2, 4.4, { c: RED }); for (const s of [-1, 1]) { k.cyl('iron', 0.09, 0.09, 0.5, s * 0.85, 1.2, 4.7, { rx: Math.PI / 2, c: 0x33353a }, 10).cyl('iron', 0.26, 0.26, 0.07, s * 0.85, 1.2, 4.95, { rx: Math.PI / 2, c: 0x44464c }, 18); k.box('gold', 0.05, 0.05, 6.2, s * 1.12, 3.05, 1.0, GO); k.cyl('iron', 0.3, 0.3, 1.1, s * 1.12, 0.95, 3.5, { rx: Math.PI / 2, c: BK }, 16).cyl('gold', 0.31, 0.31, 0.08, s * 1.12, 0.95, 4.0, { rx: Math.PI / 2, ...GO }, 16); k.box('paint', 0.5, 0.06, 6.4, s * 1.1, 1.85, 1.2, { c: RED }); k.snowTop(0.5, 6.4, 0.08, s * 1.1, 1.88, 1.2); k.string([s * 1.16, 3.1, -1.4], [s * 1.16, 3.1, 4.1], 0.22, 0.26, 0, 0.9, false); }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.beam('iron', [s * (0.12 + i * 0.16), 1.0, 4.55 - i * 0.02], [s * (0.12 + i * 0.15), 0.24, 5.15 - i * 0.09], 0.07, 0.05, { c: 0x5a1016 }); k.wreath(0.52, 0, 2.55, 4.68, 0, 14); k.snowTop(1.2, 4.4, 0.16, 0, 3.46, 1.2);
}
function tender(k: Kit) { k.box('paint', 2.3, 0.3, 5.2, 0, 1.2, 0, { c: BK }); k.slab('paint', 2.4, 1.45, 5.0, 0, 1.35, 0, { c: RED }); k.box('gold', 2.46, 0.07, 5.06, 0, 2.7, 0, GO); for (const s of [-1, 1]) { k.box('gold', 0.03, 0.05, 4.4, s * 1.22, 2.45, 0, GO).box('gold', 0.03, 0.05, 4.4, s * 1.22, 1.65, 0, GO); k.geo('gold', new THREE.CircleGeometry(0.3, 20), s * 1.23, 2.05, 0, { ry: (s * Math.PI) / 2, ...GO }); } for (let i = 0; i < 46; i++) k.ball('paint', k.rng.range(0.16, 0.3), k.rng.range(-0.95, 0.95), 2.85 + k.rng.range(0, 0.25), k.rng.range(-2.2, 2.2), { c: 0x16171b, s: [1, 0.8, 1] }, 5); }
function coach(k: Kit, n: number) {
  const L = 9.4, c = n % 2 ? RED : 0x14402c; k.box('paint', 2.4, 0.28, L, 0, 1.15, 0, { c: BK }); k.slab('paint', 2.55, 0.95, L, 0, 1.28, 0, { c }).slab('paint', 2.55, 0.42, L, 0, 3.15, 0, { c }); k.box('gold', 2.6, 0.06, L + 0.04, 0, 2.24, 0, GO).box('gold', 2.6, 0.06, L + 0.04, 0, 3.17, 0, GO).box('gold', 2.6, 0.05, L + 0.04, 0, 1.36, 0, GO);
  const W = 6; for (const s of [-1, 1]) { for (let i = 0; i <= W; i++) k.slab('paint', 0.12, 0.95, 0.42, s * 1.215, 2.22, (i / W - 0.5) * (L - 0.42), { c }); for (let i = 0; i < W; i++) k.win(1.02, 0.86, s * 1.19, 2.7, ((i + 0.5) / W - 0.5) * (L - 0.42), (s * Math.PI) / 2, { frame: 0xd9a548, frameMat: 'gold', cell: [0, 3, 4, 7, 8, 12][(i + n) % 6] }); for (let i = 0; i < 9; i++) k.ball('green', 0.12, s * 1.33, 3.3 - 0.1 * Math.sin(i * 1.6) ** 2, (i / 8 - 0.5) * L, { c: 0x26482e }, 6); k.string([s * 1.4, 3.3, -L / 2], [s * 1.4, 3.3, L / 2], 0.16, 0.24, n % 2 ? 0 : 'mix', 0.9, false); k.wreath(0.3, s * 1.32, 1.82, 0, (s * Math.PI) / 2, 6); }
  for (const e of [-1, 1]) { k.slab('paint', 2.5, 2.3, 0.1, 0, 1.28, e * L / 2, { c }).slab('wood', 0.8, 1.9, 0.06, 0, 1.4, e * (L / 2 + 0.05), { c: 0x7a4c2a }); k.box('iron', 0.18, 0.16, 0.9, 0, 1.15, e * (L / 2 + 0.4), { c: BK }); }
  const g = new THREE.CylinderGeometry(1.62, 1.62, L + 0.5, 24, 1, false, -0.92, 1.84); g.rotateX(-Math.PI / 2); k.geo('paint', g, 0, 2.62, 0, { c: 0x26282e }); k.snowTop(2.3, L + 0.3, 0.42, 0, 4.0, 0); for (const z of [-2.6, 2.6]) k.cyl('gold', 0.13, 0.16, 0.5, 0, 4.4, z, GO, 10);
}
const SPACING = [0, 8.0, 17.2, 27.6, 38.0, 48.4];

export class Train {
  group = new THREE.Group(); s = TRACK_LEN * 0.06; speed = 7.5; private cars: THREE.Group[] = []; private wheels: THREE.InstancedMesh; private W: { car: number; x: number; y: number; z: number; r: number }[] = []; private rods: THREE.Mesh[] = []; head: THREE.SpotLight; private steam: Steam; private beam: THREE.Mesh; pos = new THREE.Vector3(); dir = new THREE.Vector3(); private acc = 0;
  constructor(lf: ConstructorParameters<typeof Kit>[0], envs: Envs) {
    const dummy = { add() {}, shade() {}, shadeRect() {} } as unknown as typeof lf; [loco, tender, (k: Kit) => coach(k, 0), (k: Kit) => coach(k, 1), (k: Kit) => coach(k, 2), (k: Kit) => coach(k, 3)].forEach((f) => { const k = new Kit(dummy); f(k); const g = k.build(envs); g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); this.cars.push(g); this.group.add(g); });
    for (const x of [-1, 1]) { for (const z of [-1.5, 0.1, 1.7]) this.W.push({ car: 0, x: x * 0.82, y: 0.82, z, r: 0.8 }); for (const z of [3.1, 4.0, -3.4]) this.W.push({ car: 0, x: x * 0.82, y: 0.45, z, r: 0.42 }); for (let c = 1; c < 6; c++) for (const z of c === 1 ? [-1.7, 0, 1.7] : [-3.6, -2.6, 2.6, 3.6]) this.W.push({ car: c, x: x * 0.8, y: 0.46, z, r: 0.44 }); }
    const k = new Kit(dummy); k.torus('iron', 0.93, 0.08, 0, 0, 0, { ry: Math.PI / 2, c: 0x70737a }, 30); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; k.box('paint', 0.07, 1.8, 0.09, 0, 0, 0, { rx: a, c: 0x9a141e }); } k.cyl('gold', 0.16, 0.16, 0.2, 0, 0, 0, { rz: Math.PI / 2, ...GO }, 12); const wg = k.build(envs), parts = wg.children as THREE.Mesh[];
    // merge wheel parts into one instanced mesh using vertex colours
    const g = mergeAll(parts.map((m) => m.geometry)); this.wheels = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35, envMap: envs.ornament }), { key: 'wheel' }), this.W.length); this.wheels.frustumCulled = false; this.group.add(this.wheels);
    for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 3.5), patch(new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 1, roughness: 0.2, envMap: envs.ornament }), { key: 'wheel2' })), p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.3), m.material); m.userData.x = p.userData.x = x; p.userData.piston = true; this.rods.push(m, p); this.cars[0].add(m, p); }
    this.head = new THREE.SpotLight(0xffe2b0, 900, 90, 0.34, 0.7, 1.7); this.head.position.set(0, 3.55, 4.8); this.head.target.position.set(0, -1.5, 40); this.cars[0].add(this.head, this.head.target);
    const cg = new THREE.ConeGeometry(6.4, 26, 32, 1, true); cg.translate(0, -13, 0); cg.rotateX(-Math.PI / 2); this.beam = new THREE.Mesh(cg, shader({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vZ; varying vec3 vN2, vV; varying vec3 vWP; void main(){ vZ = position.z/26.; vec4 w = modelMatrix*vec4(position,1.); vWP = w.xyz; vN2 = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vZ; varying vec3 vN2, vV; varying vec3 vWP; void main(){ float e = pow(abs(dot(vN2,vV)),2.4); float n = texture2D(uNoise,vWP.xz*.06+vec2(uTime*.02,0.)).r; gl_FragColor = vec4(vec3(1.,.86,.60)*e*pow(1.-clamp(vZ,0.,1.),1.8)*.16*(.6+n),1.); }' })); this.beam.position.set(0, 3.5, 4.7); this.beam.renderOrder = 5; this.cars[0].add(this.beam);
    this.steam = new Steam(); this.group.add(this.steam.points);
  }
  /** Jump to a point on the line, 0..1. */
  setProgress(t: number) { this.s = t * TRACK_LEN; }
  update(dt: number, t: number) {
    this.s = (this.s + dt * this.speed) % TRACK_LEN; const a = new THREE.Vector3(), b = new THREE.Vector3(), at = (s: number, o: THREE.Vector3) => TRACK.getPointAt((((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN) / TRACK_LEN, o);
    this.cars.forEach((c, i) => { const h = i === 1 ? 1.7 : 3; at(this.s - SPACING[i] + h, a); at(this.s - SPACING[i] - h, b); c.position.copy(a).add(b).multiplyScalar(0.5); c.position.y += 0.06; const d = a.sub(b).normalize(); c.rotation.set(0, 0, 0); c.lookAt(c.position.clone().add(d)); c.updateMatrixWorld(); if (!i) { this.pos.copy(c.position); this.dir.copy(d); } });
    const o = new THREE.Object3D(); this.W.forEach((w, i) => { o.position.set(w.x, w.y, w.z); o.rotation.set(this.s / w.r, 0, 0); o.scale.set(1, w.r, w.r); o.updateMatrix(); this.wheels.setMatrixAt(i, o.matrix.premultiply(this.cars[w.car].matrixWorld)); }); this.wheels.instanceMatrix.needsUpdate = true;
    const ph = this.s / 0.8; this.rods.forEach((r) => { const q = ph + (r.userData.x > 0 ? 0 : Math.PI / 2), y = 0.82 + Math.cos(q) * 0.42, z = 0.1 + Math.sin(q) * 0.42; if (r.userData.piston) { r.position.set(r.userData.x * 1.12, (y + 0.95) / 2, z + 2.6); r.rotation.x = Math.atan2(y - 0.95, 2.2); } else r.position.set(r.userData.x * 1.02, y, z); });
    this.acc += dt * 34; const chuff = 0.55 + 0.45 * Math.sin(ph * 4), M = this.cars[0].matrixWorld; while (this.acc > 1) { this.acc--; this.steam.emit(a.set(0, 4.9, 3.9).applyMatrix4(M), this.dir, this.speed, 0.7 + chuff * 0.9, t, 0); if (this.steam.n % 5 === 0) for (const x of [-1, 1]) this.steam.emit(b.set(x * 1.3, 0.8, 3.7).applyMatrix4(M), this.dir, this.speed * 0.6, 0.5, t, x); }
  }
}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const mergeAll = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))!;

class Steam {
  points: THREE.Points; n = 0; private N = 560; private p; private v; private r = new Rng(3);
  constructor() {
    const N = this.N, g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.v = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-999), 4); g.setAttribute('position', this.p); g.setAttribute('aV', this.v); const s = new Float32Array(N * 3); this.sv = new THREE.BufferAttribute(s, 3); g.setAttribute('aS', this.sv);
    this.points = new THREE.Points(g, shader({ uniforms: { tDot: { value: softDot() }, uPx: PX }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aV; attribute vec3 aS; varying vec4 vC; varying float vR; uniform float uPx; void main(){ float t = uTime-aV.w; float L = 6.5; float k = t/L; if(k<0.||k>1.){ gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; } vR = aS.y*6.28+t*.3; vec3 q = position+aV.xyz*(1.-exp(-t*1.1))/1.1+vec3(uWind*t*.5,t*.55,0.)+vec3(sin(t+aS.y*30.),0.,cos(t*.9+aS.y*20.))*.3*t*.4; vec4 mv = viewMatrix*vec4(q,1.); gl_Position = projectionMatrix*mv; gl_PointSize = min(aS.x*(.9+k*5.5)*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.),300.*uPx); vec3 l = uMoonCol*.20+uFogCol*1.5+worldLight(q,vec3(0.,-.3,0.))*.22+vec3(1.,.5,.2)*.35*exp(-t*2.2); vC = vec4(applyFog(l,q,cameraPosition),smoothstep(0.,.05,k)*pow(1.-k,1.7)*.40*smoothstep(1.,8.,-mv.z)); }`,
      fragmentShader: `varying vec4 vC; varying float vR; uniform sampler2D tDot; void main(){ vec2 q = gl_PointCoord-.5; float c = cos(vR), s = sin(vR); q = mat2(c,-s,s,c)*q; vec2 dq = gl_PointCoord*2.-1.; float dt = max(0.,exp(-dot(dq,dq)*3.6)-.03); float n = texture2D(uNoise,q*.55+vR*.31).r*.65+texture2D(uNoise,q*1.6-vR*.17).g*.35; float a = dt*smoothstep(.34-.22*dt,.80-.16*dt,n)*1.5*vC.a; if(a<.004) discard; gl_FragColor = vec4(vC.rgb,a); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 3; this.points.name = 'steam';
  }
  private sv: THREE.BufferAttribute;
  emit(p: THREE.Vector3, d: THREE.Vector3, speed: number, size: number, t: number, side: number) { const i = this.n++ % this.N, r = this.r; this.p.setXYZ(i, p.x, p.y, p.z); const sx = -d.z * side * 2.5, sz = d.x * side * 2.5; this.v.setXYZW(i, d.x * speed * 0.25 + r.range(-0.3, 0.3) + sx, side ? 0.2 : r.range(3, 4.4), d.z * speed * 0.25 + r.range(-0.3, 0.3) + sz, t); this.sv.setXYZ(i, size * r.range(0.8, 1.2), r.next(), 0); this.p.needsUpdate = this.v.needsUpdate = this.sv.needsUpdate = true; }
}
export { TAU, U };
