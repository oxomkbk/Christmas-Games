import * as THREE from 'three';
import { patch, U } from '../core/shared';
import { fbm, Rng, smooth, TAU } from '../core/rng';
import { bark, plaster, roofTile, snowSurface, stone, velvet, windowAtlas, wood, canvasTexture } from '../textures/procedural';
import { bulbMaterial, starGeometry } from './Tree';
import type { Envs } from './Env';
import type { LightField } from './LightField';
import { softDot } from '../textures/procedural';
import { shader } from '../core/shared';

export type MatName = 'plaster' | 'stone' | 'wood' | 'timber' | 'roof' | 'snow' | 'window' | 'iron' | 'gold' | 'cloth' | 'paint' | 'glow' | 'green' | 'ice' | 'sign' | 'stained' | 'fir';
const UVS: Record<MatName, number> = { plaster: 0.3, stone: 0.3, wood: 0.42, timber: 0.8, roof: 0.42, snow: 0.35, window: 0, iron: 1, gold: 1, cloth: 0.8, paint: 1, glow: 1, green: 1.4, ice: 1, sign: 0, stained: 0, fir: 0 };

export const WIN = { lit: { value: 1 } };

class Buf { p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = []; d: number[] = []; }
interface O { rx?: number; ry?: number; rz?: number; c?: THREE.ColorRepresentation; s?: number | [number, number, number]; k?: number }
export interface Smoke { x: number; y: number; z: number; size: number; rise: number; warm: number }

/**
 * Builder's kit: every building and prop is assembled from shaped parts into a handful of
 * merged meshes, so a whole town costs only a few dozen draw calls.
 */
export class Kit {
  private bufs = new Map<string, Buf>(); private M = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private cache = new Map<string, THREE.BufferGeometry>();
  /** 0 while building something that stands under a roof. */
  dry = 1;
  /** Only the town kit dances; `still` keeps chosen landmarks on their feet. */
  dances = false; still = false; private bp: number[] = [];
  private pivot(x: number, z: number, loose: boolean): [number, number, number] { if (!this.dances || this.still) return [0, 0, 0]; if (this.stack.length) { const e = (this.stack.length > 1 ? this.stack[1] : this.M).elements; return [e[12], e[13], e[14]]; } return loose && Math.hypot(x, z) > 0.5 ? [x, 0, z] : [0, 0, 0]; }
  bulbs: number[] = []; smokes: Smoke[] = []; signs: { text: string; sub: string; u: number }[] = []; rng = new Rng(2024);
  constructor(public lf: LightField) {}
  push(x: number, y: number, z: number, ry = 0, s = 1) { this.stack.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s))); return this; }
  pushM(m: THREE.Matrix4) { this.stack.push(this.M.clone()); this.M.multiply(m); return this; }
  pop() { this.M = this.stack.pop()!; return this; }
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  yaw() { return Math.atan2(this.M.elements[8], this.M.elements[10]); }
  light(x: number, y: number, z: number, c: THREE.ColorRepresentation, p: number, r: number, facing?: number) { const w = this.world(x, y, z); this.lf.add(w.x, w.y, w.z, c, p, r, facing === undefined ? undefined : facing + this.yaw()); }
  /** type: 0 warm, 1 red, 2 green, 3 blue */
  bulb(x: number, y: number, z: number, type = 0, gain = 1) { const w = this.world(x, y, z); this.bulbs.push(w.x, w.y, w.z, 0, this.rng.next(), type, gain); this.bp.push(...this.pivot(w.x, w.z, false)); }
  smoke(x: number, y: number, z: number, size = 1, rise = 1, warm = 0) { const w = this.world(x, y, z); this.smokes.push({ x: w.x, y: w.y, z: w.z, size, rise, warm }); }

  private g(k: string, f: () => THREE.BufferGeometry) { let g = this.cache.get(k); if (!g) { g = f(); this.cache.set(k, g); } return g; }
  /** Add any geometry at a local position. */
  geo(m: MatName, g: THREE.BufferGeometry, x: number, y: number, z: number, o: O = {}) {
    const sc = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), new THREE.Vector3(sc[0], sc[1], sc[2]));
    const W = this.M.clone().multiply(L), N = new THREE.Matrix3().getNormalMatrix(W), e = W.elements;
    const wx = e[12], wz = e[14], r = Math.hypot(wx, wz);
    const key = m + '|' + (r < 50 ? 'C' : r > 235 ? 'F' : 'O' + ((Math.floor((Math.atan2(wx, wz) / Math.PI) * 4) + 8) % 8));
    let b = this.bufs.get(key); if (!b) { b = new Buf(); this.bufs.set(key, b); }
    const P = g.attributes.position, Q = g.attributes.normal, T = g.attributes.uv, base = b.p.length / 3, v = new THREE.Vector3(), n = new THREE.Vector3(), us = UVS[m];
    const col = new THREE.Color(o.c ?? 0xffffff); if (o.k) col.multiplyScalar(o.k); const VC = g.attributes.color;
    const uo = this.rng.next() * 7, pv = this.pivot(wx, wz, m !== 'iron' && r < 200), Pi = (v: number) => Math.max(-32000, Math.min(32000, Math.round(v * 64)));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i);
      if (us > 0) { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), X = v.x * sc[0], Y = v.y * sc[1], Z = v.z * sc[2]; if (ay > ax && ay > az) b.u.push(X * us + uo, Z * us); else if (ax > az) b.u.push(Z * us + uo, Y * us); else b.u.push(X * us + uo, Y * us); }
      else b.u.push(T.getX(i), T.getY(i));
      v.applyMatrix4(W); n.applyMatrix3(N).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z);
      b.d.push(this.dry, Pi(pv[0]), Pi(pv[2]), Pi(pv[1])); if (VC) b.c.push(VC.getX(i) * col.r, VC.getY(i) * col.g, VC.getZ(i) * col.b); else b.c.push(col.r, col.g, col.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(base + i);
    return this;
  }
  box(m: MatName, w: number, h: number, d: number, x: number, y: number, z: number, o: O = {}) { return this.geo(m, this.g('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, { ...o, s: [w, h, d] }); }
  /** Box resting on y */
  slab(m: MatName, w: number, h: number, d: number, x: number, y: number, z: number, o: O = {}) { return this.box(m, w, h, d, x, y + h / 2, z, o); }
  cyl(m: MatName, r0: number, r1: number, h: number, x: number, y: number, z: number, o: O = {}, seg = 12) { const g = this.g(`cy${r0.toFixed(2)}_${r1.toFixed(2)}_${seg}`, () => new THREE.CylinderGeometry(r1, r0, 1, seg)); return this.geo(m, g, x, y, z, { ...o, s: [1, h, 1] }); }
  /** A tuft of real fir sprigs: used for every garland, wreath and window box. */
  private tuft(r: number, x: number, y: number, z: number, o: O) {
    const g = this.g('tuft', () => { const q = new Rng(5), P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + q.range(-0.3, 0.3), e = q.range(-0.7, 0.9), d = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), s = new THREE.Vector3().crossVectors(d, up).normalize().applyAxisAngle(d, q.range(-0.9, 0.9)); const b = P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const p = d.clone().multiplyScalar(-0.35 + v * 1.75).addScaledVector(s, (u - 0.5) * 1.15); P.push(p.x, p.y - v * v * 0.25, p.z); const n = p.clone().normalize().add(up.clone().multiplyScalar(0.4)).normalize(); N.push(n.x, n.y, n.z); T.push(u, v); } I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); return G; });
    return this.geo('fir', g, x, y, z, { ...o, s: r * 1.5, ry: this.rng.next() * TAU, rx: this.rng.range(-0.4, 0.4) });
  }
  ball(m: MatName, r: number, x: number, y: number, z: number, o: O = {}, seg = 14): this { if (m === 'green' && Kit.spray) return this.tuft(r, x, y, z, o); const s = o.s as [number, number, number] | undefined; return this.geo(m, this.g('sp' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))), x, y, z, { ...o, s: s ? [r * s[0], r * s[1], r * s[2]] : r }); }
  cone(m: MatName, r: number, h: number, x: number, y: number, z: number, o: O = {}, seg = 12) { return this.geo(m, this.g('co' + seg, () => { const g = new THREE.ConeGeometry(1, 1, seg); g.translate(0, 0.5, 0); return g; }), x, y, z, { ...o, s: [r, h, r] }); }
  torus(m: MatName, R: number, t: number, x: number, y: number, z: number, o: O = {}, seg = 28) { return this.geo(m, this.g(`to${(t / R).toFixed(3)}_${seg}`, () => new THREE.TorusGeometry(1, t / R, 8, seg)), x, y, z, { ...o, s: R }); }
  /** A straight member between two points. */
  beam(m: MatName, a: [number, number, number], b: [number, number, number], w: number, d: number, o: O = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), l = D.length(); D.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), c = A.add(B).multiplyScalar(0.5);
    return this.geo(m, this.g('box', () => new THREE.BoxGeometry(1, 1, 1)), c.x, c.y, c.z, { ...o, rx: e.x, ry: e.y, rz: e.z, s: [w, l, d] });
  }
  /** Extruded flat outline in the XY plane, centred on z. */
  plate(m: MatName, pts: [number, number][], depth: number, x: number, y: number, z: number, o: O = {}) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return this.geo(m, g, x, y, z, o);
  }

  /** Lumpy, rounded blanket of snow over a gable roof whose ridge runs along z. */
  snowGable(half: number, rise: number, len: number, thick: number, x: number, y: number, z: number, ry = 0) {
    const A = 14, B = Math.max(6, Math.round(len * 1.0)), P: number[] = [], I: number[] = [], s0 = this.rng.next() * 90;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const s = (i / A) * 2 - 1, u = Math.sign(s) * Math.pow(Math.abs(s), 0.86), px = u * half, pz = (j / B - 0.5) * len;
      const eave = (1 - Math.abs(u)) * half * 1.5, gab = (0.5 - Math.abs(j / B - 0.5)) * len;
      const e = Math.min(1, Math.min(eave, gab) / 0.42), t = Math.pow(e, 0.45) * thick * (0.8 + 0.5 * fbm(px * 0.5 + s0, pz * 0.5, 3)) ;
      const ridge = Math.sqrt(u * u + 0.004); P.push(px * (1 + 0.02 * e), rise * (1 - ridge) + t - 0.02, pz);
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.geo('snow', g, x, y, z, { ry });
  }
  /** Snow pillow on a flat top. */
  snowTop(w: number, d: number, h: number, x: number, y: number, z: number, o: O = {}) {
    const big = w * d > 0.9; return this.geo('snow', this.g(big ? 'pilB' : 'pil', () => { const g = new THREE.SphereGeometry(1, big ? 12 : 8, big ? 5 : 2, 0, TAU, 0, Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), r = Math.hypot(a, b), q = Math.max(Math.abs(a), Math.abs(b)) || 1, k = r > 0 ? 1 + (r / q - 1) * 0.8 : 1; p.setXYZ(i, a * k, Math.pow(p.getY(i), 0.6) * (1 + 0.12 * Math.sin(a * 7 + b * 4)), b * k); } g.computeVertexNormals(); return g; }), x, y, z, { ...o, s: [w / 2, h, d / 2] });
  }
  icicles(x0: number, x1: number, y: number, z: number, axis: 'x' | 'z' = 'x', n = 10) { const r = this.rng; for (let i = 0; i < n; i++) { const t = r.range(x0, x1), h = r.range(0.12, 0.62) * (r.chance(0.2) ? 1.5 : 1); this.cone('ice', 0.045, h, axis === 'x' ? t : z, y, axis === 'x' ? z : t, { rx: Math.PI }, 5); } }
  /** Lit window with frame, sill and snow. */
  win(w: number, h: number, x: number, y: number, z: number, ry: number, o: { arch?: boolean; shutter?: number; box?: boolean; frame?: number; light?: number; cell?: number; frameMat?: MatName } = {}) {
    const r = this.rng, cell = o.cell ?? r.int(0, 15), cx = (cell % 4) / 4, cy = 0.75 - Math.floor(cell / 4) / 4, e = 0.002;
    this.push(x, y, z, ry);
    const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, cx + e + uv.getX(i) * (0.25 - 2 * e), cy + e + uv.getY(i) * (0.25 - 2 * e));
    const seed = r.next(); const C = new THREE.Color(); C.setRGB(seed, r.chance(0.86) ? 1 : 0.12, r.chance(0.16) ? 1 : 0); this.geo('window', g, 0, 0, 0.035, { c: C });
    const fc = o.frame ?? 0x4a3020, fm = o.frameMat ?? 'timber', t = 0.09;
    this.box(fm, w + 2 * t, t, 0.16, 0, h / 2 + t / 2, 0.05, { c: fc }).box(fm, t, h, 0.16, -w / 2 - t / 2, 0, 0.05, { c: fc }).box(fm, t, h, 0.16, w / 2 + t / 2, 0, 0.05, { c: fc }).box(fm, w + 0.36, 0.1, 0.30, 0, -h / 2 - 0.05, 0.12, { c: fc });
    this.snowTop(w + 0.34, 0.28, 0.09, 0, -h / 2, 0.14); this.snowTop(w + 0.2, 0.17, 0.05, 0, h / 2 + t, 0.05);
    if (o.shutter !== undefined) for (const s of [-1, 1]) { this.box('wood', w * 0.48, h, 0.05, s * (w * 0.75 + t), 0, 0.06, { c: o.shutter }); this.box('wood', w * 0.36, 0.05, 0.03, s * (w * 0.75 + t), h * 0.2, 0.1, { c: o.shutter, k: 0.7 }); }
    if (o.box) { this.box('wood', w + 0.2, 0.2, 0.24, 0, -h / 2 - 0.2, 0.24, { c: 0x6a4326 }); for (let i = 0; i < 6; i++) this.ball('green', r.range(0.09, 0.14), (i / 5 - 0.5) * w, -h / 2 - 0.06, 0.26, { c: 0x2b4a2c }, 7); for (let i = 0; i < 7; i++) this.bulb((i / 6 - 0.5) * (w + 0.1), -h / 2 - 0.02 - 0.05 * Math.sin(i * 2), 0.39, 0, 0.5); }
    if (o.light) this.light(0, 0, 0.3, 0xff9a48, o.light, 9, 0);
    this.pop();
  }
  wreath(R: number, x: number, y: number, z: number, ry = 0, lights = 10) {
    this.push(x, y, z, ry); const r = this.rng;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; this.ball('green', R * 0.27, Math.cos(a) * R, Math.sin(a) * R, 0, { c: r.pick([0x20402a, 0x2a4c2e, 0x18342a]) }, 7); if (i % 3 === 0) this.ball('paint', R * 0.09, Math.cos(a + 0.2) * R, Math.sin(a + 0.2) * R, R * 0.22, { c: 0xb01020 }, 8); }
    for (let i = 0; i < lights; i++) { const a = (i / lights) * TAU; this.bulb(Math.cos(a) * R, Math.sin(a) * R, R * 0.3, 0, 0.45); }
    for (const s of [-1, 1]) this.ball('cloth', R * 0.26, s * R * 0.26, -R * 0.95, R * 0.25, { c: 0xa80f1c, s: [1.2, 0.75, 0.5] }, 9); this.ball('cloth', R * 0.11, 0, -R * 0.95, R * 0.34, { c: 0xc21a28 }, 8);
    this.pop();
  }
  /** Hanging garland of bulbs with a slack cable. */
  string(a: [number, number, number], b: [number, number, number], sag: number, step = 0.55, type: number | 'mix' = 0, gain = 0.8, wire = true) {
    const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = Math.max(3, Math.round(l / step)); let p = a;
    for (let i = 0; i <= n; i++) { const t = i / n, q: [number, number, number] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (i && i < n) this.bulb(q[0], q[1] - 0.06, q[2], type === 'mix' ? [0, 1, 0, 2, 0, 3][i % 6] : type, gain); if (wire && i && i % 2 === 0) { this.beam('iron', p, q, 0.022, 0.022, { c: 0x151515 }); p = q; } }
  }
  lantern(x: number, y: number, z: number, s = 1, power = 1.6, radius = 13) {
    this.push(x, y, z, 0, s); const c = 0x1a1512;
    this.box('iron', 0.44, 0.05, 0.44, 0, 0, 0, { c }).box('iron', 0.38, 0.05, 0.38, 0, 0.56, 0, { c }); for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('iron', 0.035, 0.56, 0.035, a * 0.18, 0.28, b * 0.18, { c });
    this.box('glow', 0.3, 0.5, 0.3, 0, 0.28, 0, { c: 0xffb35c, k: 2.0 }); this.cone('iron', 0.34, 0.24, 0, 0.58, 0, { c, ry: Math.PI / 4 }, 4); this.snowTop(0.5, 0.5, 0.12, 0, 0.72, 0); this.ball('iron', 0.05, 0, 0.88, 0, { c }, 6);
    this.pop(); if (power) this.light(x, y + 0.3 * s, z, 0xffa04a, power, radius);
  }
  /** Pointed gothic window. */
  lancet(w: number, h: number, x: number, y: number, z: number, ry: number, frame: THREE.ColorRepresentation = 0xcfc6b8) {
    const pts: [number, number][] = [[-w / 2, 0], [w / 2, 0]]; const s = h - w * 0.95; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([w / 2 - w * 0.5 * (1 - Math.cos(t * Math.PI * 0.5)), s + w * 0.95 * Math.sin((t * Math.PI) / 2)]); } for (let i = 5; i >= 0; i--) pts.push([-pts[2 + i][0], pts[2 + i][1]]);
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])))), uv = g.attributes.uv as THREE.BufferAttribute, P = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.01 + (P.getX(i) / w + 0.5) * 0.48, P.getY(i) / h);
    this.push(x, y, z, ry); this.geo('stained', g, 0, 0, 0.03); for (let i = 1; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (i < pts.length - 0) this.beam('stone', [a[0], a[1], 0.08], [b[0], b[1], 0.08], 0.2, 0.3, { c: frame }); } this.box('stone', w + 0.5, 0.22, 0.45, 0, -0.1, 0.12, { c: frame }); this.snowTop(w + 0.45, 0.4, 0.12, 0, 0, 0.14); this.pop();
  }
  sign(text: string, sub: string, w: number, h: number, x: number, y: number, z: number, ry = 0) {
    let i = this.signs.findIndex((s) => s.text === text); if (i < 0) { i = this.signs.length; this.signs.push({ text, sub, u: i }); }
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / 8);
    this.push(x, y, z, ry); this.box('wood', w + 0.16, h + 0.16, 0.08, 0, 0, -0.05, { c: 0x5a371f }); this.geo('sign', g, 0, 0, 0); this.snowTop(w + 0.2, 0.18, 0.1, 0, h / 2 + 0.07, -0.03); this.pop();
  }

  build(envs: Envs): THREE.Group {
    const G = new THREE.Group(); G.name = 'town'; const mats = (Kit.mats ??= this.materials(envs));
    return this.assemble(G, mats);
  }
  static spray?: { map: THREE.Texture; aux: THREE.Texture };
  private static mats?: Record<MatName, THREE.Material>;
  private materials(E: Envs): Record<MatName, THREE.Material> {
    const mk = (p: THREE.MeshStandardMaterialParameters, o: Parameters<typeof patch>[1]) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...p }), { ...o, dry: true });
    const st = stone(), pl = plaster(), wd = wood(), rt = roofTile(), sn = snowSurface(), bk = bark();
    const atlas = windowAtlas(), signTex = this.signTexture();
    const mats: Record<MatName, THREE.Material> = {
      plaster: mk({ map: pl.map, normalMap: pl.normalMap, roughness: 0.92 }, { key: 'k', snow: 0.7 }), stone: mk({ map: st.map, normalMap: st.normalMap, roughness: 0.88 }, { key: 'k', snow: 0.9 }),
      wood: mk({ map: wd.map, normalMap: wd.normalMap, roughness: 0.8 }, { key: 'k', snow: 0.85 }), timber: mk({ map: bk.map, normalMap: bk.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.85 }, { key: 'tim', snow: 0.8, diffuse: 'diffuseColor.rgb *= 4.2;' }),
      roof: mk({ map: rt.map, normalMap: rt.normalMap, roughness: 0.75 }, { key: 'k', snow: 0.8 }),
      snow: mk({ map: sn.map, normalMap: sn.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.85, color: 0xdfe7f6, side: THREE.DoubleSide }, { key: 'sn', diffuse: 'diffuseColor.rgb *= uSnowTint;' }),
      iron: mk({ roughness: 0.5, metalness: 0.75, envMap: E.night }, { key: 'k', snow: 0.8 }), gold: mk({ color: 0xffffff, roughness: 0.26, metalness: 1, envMap: E.ornament }, { key: 'kg', snow: 0.4 }),
      cloth: mk({ map: velvet(), roughness: 0.92, side: THREE.DoubleSide }, { key: 'k', snow: 0.5 }), paint: mk({ roughness: 0.32, metalness: 0.05, envMap: E.ornament, envMapIntensity: 0.6 }, { key: 'k', snow: 0.4 }),
      glow: mk({ color: 0x222222, roughness: 0.4 }, { key: 'kglow', emissive: 'totalEmissiveRadiance += vColor.rgb*(.35+.65*uVillage)*(.9+.1*sin(uTime*7.+vWP.x*9.)*sin(uTime*4.3+vWP.z*5.));' }),
      green: mk({ map: bk.map, normalMap: bk.normalMap, roughness: 0.95 }, { key: 'kgreen', snow: 0.75, diffuse: 'diffuseColor.rgb = vColor.rgb*(.55+1.6*diffuseColor.g/max(vColor.g,.01)*vColor.g);' }),
      fir: mk({ map: Kit.spray!.map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, alphaToCoverage: true }, { key: 'fir', uniforms: { tAux: { value: Kit.spray!.aux } }, fragmentPars: 'uniform sampler2D tAux;', diffuse: '{ vec4 a = texture2D(tAux,vMapUv); vec3 b = texture2D(map,vMapUv).rgb; float s = smoothstep(.22,.6,a.r); diffuseColor.rgb = mix(b*1.7*(.5+a.g),vec3(.8,.86,.95),s*.8); }', normal: '{ vec3 fn = inverseTransformDirection(normalize(vNormal),viewMatrix); normal = normalize((viewMatrix*vec4(fn,0.)).xyz); }' }),
      ice: mk({ color: 0xcfe4ff, roughness: 0.08, metalness: 0.1, envMap: E.ornament, transparent: true, opacity: 0.72 }, { key: 'k' }),
      sign: mk({ map: signTex, roughness: 0.6 }, { key: 'sign', emissive: 'totalEmissiveRadiance += diffuseColor.rgb*.34*uVillage;' }),
      stained: mk({ map: stainedGlass(), roughness: 0.2, side: THREE.DoubleSide }, { key: 'stained', uniforms: { uWin: WIN.lit }, fragmentPars: 'uniform float uWin;', emissive: 'totalEmissiveRadiance += diffuseColor.rgb*diffuseColor.rgb*2.6*smoothstep(0.,.5,uWin)*(.35+.65*uVillage)*(.94+.06*sin(uTime*1.7+vWP.y)); diffuseColor.rgb *= .15;' }),
      window: mk({ map: atlas, roughness: 0.12, metalness: 0, envMap: E.night, envMapIntensity: 0.7 }, {
        key: 'win', uniforms: { uWin: WIN.lit }, fragmentPars: 'uniform float uWin; vec3 wEm;',
        diffuse: /* glsl */ `{ vec2 cell = floor(vMapUv*4.), l = fract(vMapUv*4.); vec3 V = normalize(vWP-cameraPosition); vec3 gn = normalize(cross(dFdx(vWP),dFdy(vWP))); vec3 rt = normalize(cross(vec3(0.,1.,0.),gn)); if(dot(gn,V)>0.) rt = -rt;
            vec2 pl = l + vec2(dot(V,rt),V.y)*.10/max(abs(dot(V,gn)),.35); pl = clamp(pl,.05,.95);
            vec3 back = textureLod(map,(cell+pl)/4.,1.).rgb; vec3 front = texture2D(map,vMapUv).rgb; float edge = max(abs(l.x-.5),abs(l.y-.5)); float mull = smoothstep(.16,.10,max(front.r,front.b*1.3));
            vec3 c = mix(back,front,max(mull,smoothstep(.40,.46,edge)));
            if(vColor.b>.5){ float x = .5+.36*sin(uTime*.13+vColor.r*50.); vec2 q = l-vec2(x,.44); float body = smoothstep(.20,.15,length(q*vec2(1.,.62)+vec2(0.,.17)))+smoothstep(.095,.07,length(q-vec2(0.,.10))); c = mix(c,c*.20,clamp(body,0.,1.)*(1.-mull)*.85); }
            float on = smoothstep(vColor.r*.86,vColor.r*.86+.12,uWin)*vColor.g;
            float fl = .92+.08*sin(uTime*(2.+vColor.r*4.)+vColor.r*80.);
            wEm = pow(c,vec3(1.45))*vec3(1.,.86,.74)*on*fl*1.9*(.4+.6*uVillage); { float hs = hash21(floor(vWP.xz*.11)); float lv = hash21(floor(vWP.xz*.11)+floor(vWP.y*.35)*7.+floor(uTime*4.2)*3.1); wEm = mix(wEm, max(wEm.r,wEm.g)*hue(hs+uTime*.09)*(.25+3.2*uBeat*step(.42,lv)), uParty*.9); }
            diffuseColor.rgb = c*.12+vec3(.012,.018,.03); }`,
        emissive: 'totalEmissiveRadiance += wEm;',
      }),
    };
    return mats;
  }
  private assemble(G: THREE.Group, mats: Record<MatName, THREE.Material>) {
    for (const [key, b] of this.bufs) {
      const name = key.split('|')[0] as MatName, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('aDry', new THREE.BufferAttribute(new Int16Array(b.d), 4));
      g.setIndex(b.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1)); g.computeBoundingSphere(); if (this.dances) g.boundingSphere!.radius += 34;
      const m = new THREE.Mesh(g, mats[name]); m.name = key; m.castShadow = !['window', 'glow', 'ice', 'sign', 'stained'].includes(name) && !key.endsWith('F'); m.receiveShadow = name !== 'glow'; G.add(m);
    }
    this.bufs.clear();
    if (this.smokes.length) G.add(smokePoints(this.smokes));
    if (!this.bulbs.length) return G;
    const n = this.bulbs.length / 7, p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set(this.bulbs.slice(i * 7, i * 7 + 3), i * 3); a.set(this.bulbs.slice(i * 7 + 3, i * 7 + 7), i * 4); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(p, 3)); bg.setAttribute('aL', new THREE.BufferAttribute(a, 4)); bg.setAttribute('aPv', new THREE.BufferAttribute(new Float32Array(this.bp), 3)); const pts = new THREE.Points(bg, bulbMaterial(false)); pts.frustumCulled = false; pts.renderOrder = 4; pts.name = 'bulbs'; G.add(pts);
    return G;
  }
  private signTexture() {
    return canvasTexture(1024, 1024, (g) => {
      const S = this.signs; g.fillStyle = '#2c1a0f'; g.fillRect(0, 0, 1024, 1024);
      S.forEach((s, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; g.save(); g.translate(x, y); const q = g.createLinearGradient(0, 0, 0, 128); const pal = [['#5a1218', '#3a0a10'], ['#173826', '#0d2418'], ['#1b2a4a', '#0f1a30'], ['#4a2c14', '#2c190a']][i % 4]; q.addColorStop(0, pal[0]); q.addColorStop(1, pal[1]); g.fillStyle = q; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#d9b26a'; g.lineWidth = 3; g.strokeRect(9, 9, 494, 110); g.fillStyle = '#f2d9a2'; g.textAlign = 'center'; g.font = '600 52px "Noto Serif SC","Songti SC","Noto Serif CJK SC",serif'; g.fillText(s.text, 256, 68); g.font = 'italic 27px "Cormorant Garamond",Georgia,serif'; g.fillText(s.sub, 256, 103); g.restore(); });
    });
  }
}

/** Leaded glass: left half a lancet, right half a rose. */
function stainedGlass() {
  return canvasTexture(1024, 512, (g) => {
    const r = new Rng(12), C = ['#ffb545', '#e8452c', '#3f7be0', '#ffd98a', '#c22a4a', '#4aa37a', '#f08a30', '#6a5ad8'];
    g.fillStyle = '#0a0806'; g.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { g.fillStyle = r.pick(x === 0 || x === 5 ? [C[2], C[4]] : C); const X = 8 + x * 83, Y = 6 + y * 31.6; g.beginPath(); if ((x + y) % 2) { g.moveTo(X + 40, Y); g.lineTo(X + 78, Y + 14); g.lineTo(X + 40, Y + 28); g.lineTo(X + 2, Y + 14); } else g.rect(X + 2, Y + 1, 76, 27); g.fill(); }
    g.fillStyle = '#ffe6a6'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(256, 70 + i * 122, 44, 0, TAU); g.fill(); } g.fillStyle = '#c8302a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(256, 70 + i * 122, 24, 0, TAU); g.fill(); }
    g.fillStyle = '#0a0806'; for (let i = 1; i < 3; i++) g.fillRect((i * 512) / 3 - 6, 0, 12, 512);
    g.translate(768, 256);
    for (let k = 0; k < 4; k++) { const R0 = [36, 96, 160, 214][k], R1 = [90, 154, 208, 248][k], n = [8, 16, 16, 32][k]; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; g.fillStyle = C[(i * (k + 1) + k * 3) % C.length]; g.beginPath(); g.arc(0, 0, R1, a + 0.035, b - 0.035); g.arc(0, 0, R0, b - 0.05, a + 0.05, true); g.fill(); } }
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(0, 0, 32, 0, TAU); g.fill();
  });
}

/** Drifting smoke and steam, one draw call for every chimney and kettle in town. */
export function smokePoints(em: Smoke[], per = 13) {
  const n = em.length * per, p = new Float32Array(n * 3), a = new Float32Array(n * 4), r = new Rng(6);
  em.forEach((e, i) => { for (let k = 0; k < per; k++) { const q = i * per + k; p.set([e.x, e.y, e.z], q * 3); a.set([(k + r.next() * 0.6) / per, e.size, e.rise, r.next() + (e.warm ? 2 : 0)], q * 4); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 4));
  const m = new THREE.Points(g, shader({
    uniforms: { tDot: { value: softDot() }, uPx: PXR }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute vec4 aS; varying vec4 vC; varying float vR; uniform float uPx; void main(){ float t = fract(aS.x+uTime*.045/aS.z); float s = fract(aS.w); vR = s*6.28+t*1.6;
      vec3 q = position; float h = t*aS.z*7.5; q.y += h; vec2 w = vec2(1.,.35)*uWind; q.xz += w*(t*t*6.*aS.z)+vec2(sin(t*7.+s*20.+uTime*.3),cos(t*6.+s*31.))*t*.6*aS.y;
      float size = aS.y*(.45+t*2.6); vec4 mv = viewMatrix*modelMatrix*vec4(q,1.); gl_Position = projectionMatrix*mv; gl_PointSize = min(size*projectionMatrix[1][1]*450.*uPx/max(-mv.z,.5),260.*uPx);
      vec3 l = uMoonCol*.13+uFogCol*1.2+worldLight(q,vec3(0.,-.2,0.))*.17; if(aS.w>2.) l += vec3(1.,.55,.25)*.12*(1.-t);
      for(int i=0;i<4;i++) l += uFlashCol[i]*.03;
      float a = smoothstep(0.,.08,t)*pow(1.-t,1.5)*.30; vC = vec4(applyFog(l,q,cameraPosition),a*smoothstep(1.5,9.,-mv.z)); }`,
    fragmentShader: /* glsl */ `varying vec4 vC; varying float vR; uniform sampler2D tDot; void main(){ vec2 q = gl_PointCoord-.5; float c = cos(vR), s = sin(vR); q = mat2(c,-s,s,c)*q; vec2 dq = gl_PointCoord*2.-1.; float dt = max(0.,exp(-dot(dq,dq)*3.6)-.03); float n = texture2D(uNoise,q*.55+vR*.3).r*.65+texture2D(uNoise,q*1.6-vR*.2).g*.35; float a = dt*smoothstep(.34-.22*dt,.80-.16*dt,n)*1.6*vC.a; if(a<.004) discard; gl_FragColor = vec4(vC.rgb,a); }`,
  })); m.frustumCulled = false; m.renderOrder = 3; m.name = 'smoke'; return m;
}
import { PX as PXR } from './Sky';
export { starGeometry, smooth };
