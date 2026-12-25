import * as THREE from 'three';
import { clamp, smooth } from '../core/rng';
import { TREE, treeRadius } from '../world/Tree';

export const BPM = 136, BEATS = 224, LANE = 2.7, HALF = 4.35;
/** The mirror-ball moon the whole run is aimed at. */
export const MOON = new THREE.Vector3(46, 232, -196), MOON_R = 27;
type P = [number, number, number];
/** Stretches of track: from beat, points up to the next stretch. Speed is worked out from length, so the picture always lands on the music. */
const helix: P[] = Array.from({ length: 27 }, (_, i) => { const k = i / 26, y = 5.5 + 40.5 * Math.pow(k, 1.08), a = -1.72 - k * 6.283 * 3.15, r = treeRadius(Math.max(y, TREE.base)) + 14 + 2.5 * k; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
const LEGS: [number, P[]][] = [
  [0, [[-352, 96, 128], [-316, 80, 104], [-276, 58, 70], [-236, 36, 36], [-204, 19, 10]]],
  [16, [[-174, 12, 0], [-142, 11, 3], [-105, 11.5, -5], [-72, 11, 0], [-47, 12.5, 3], [-32, 12.5, 14], [-14, 12.5, 29], [9, 13, 31], [27, 13.8, 18], [32, 14.8, -4], [21, 15.6, -25], [0, 16.2, -33], [-22, 16, -25], [-34, 15, -5], [-36, 13, 18], [-42, 9.5, 42], [-54, 5.5, 66]]],
  [48, [[-67, 2.4, 88], [-77, 1.1, 115], [-71, 1.1, 141], [-48, 1.2, 161], [-16, 1.2, 168], [7, 1.2, 162], [13, 1.1, 150], [6, 1.0, 138], [0, 0.9, 126], [0, 0.9, 112], [0, 3.6, 98], [0, 13.5, 84]]],
  [80, [[0, 28, 68], [-3, 40, 48], [-18, 50, 28], [-38, 58, 14]]],
  [96, [[-60, 63, -8], [-76, 63, -44], [-60, 62, -82], [-20, 64, -106], [28, 67, -104], [68, 67, -76], [88, 65, -32], [84, 64, 16], [58, 63, 52]]],
  [128, [[20, 61, 74], [-22, 52, 72], [-52, 38, 48], [-55, 23, 18], [-41, 11, -6]]],
  [144, helix],
  [176, [[2, 55, 13], [14, 70, -6], [28, 96, -40], [40, 132, -84], [40, 170, -124], [22, 204, -152], [4, 226, -184], [10, 236, -222], [40, 240, -240], [74, 238, -230], [90, 230, -200], [84, 214, -164], [58, 186, -118], [28, 140, -60], [6, 86, 6], [-2, 40, 62], [-1, 12, 104]]],
  [208, [[0, 1.4, 122], [0, 0.8, 136], [0, 0.8, 149], [0, 0.8, 162]]],
];
/** Extra roll in turns, eased between beats: corkscrews in weightlessness, belly to the moon. */
const ROLL: [number, number][] = [[0, 0], [116, 0], [121.5, 1], [128, 1], [184, 1], [188, 1.23], [195, 1.23], [198, 1], [201, 1], [205, 2], [224, 2]];
const N = 8; // samples per beat
export interface Frame { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3 }
export const frame = (): Frame => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() });

export class Path {
  readonly from = -6; readonly to = BEATS + 10; private F: Frame[] = []; length = 0; speed: number[] = [];
  constructor() {
    const pts: THREE.Vector3[] = [], at: number[] = []; LEGS.forEach(([, l]) => { at.push(pts.length); l.forEach((p) => pts.push(new THREE.Vector3(...p))); }); const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = pts.length - 1; const M = 6000, L = new Float64Array(M + 1), v = new THREE.Vector3(), w = new THREE.Vector3(); c.getPoint(0, w); for (let i = 1; i <= M; i++) { c.getPoint(i / M, v); L[i] = L[i - 1] + v.distanceTo(w); w.copy(v); } this.length = L[M];
    const S = (u: number) => { const x = clamp(u) * M, i = Math.min(M - 1, Math.floor(x)); return L[i] + (L[i + 1] - L[i]) * (x - i); }, inv = (s: number) => { let a = 0, b = M; while (b - a > 1) { const m = (a + b) >> 1; L[m] < s ? (a = m) : (b = m); } return (a + clamp((s - L[a]) / Math.max(1e-9, L[b] - L[a]))) / M; };
    // beat -> distance through the act boundaries, monotone and smooth
    const X = [...LEGS.map((l) => l[0]), BEATS], Y = [...at.map((i) => S(i / n)), this.length], D = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])), T = X.map((_, i) => (i === 0 ? D[0] * 0.8 : i === X.length - 1 ? 0 : (2 * D[i - 1] * D[i]) / (D[i - 1] + D[i])));
    const dist = (b: number) => { if (b <= 0) return b * T[0]; if (b >= BEATS) return this.length; let i = 0; while (b > X[i + 1]) i++; const h = X[i + 1] - X[i], s = (b - X[i]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * Y[i] + (s3 - 2 * s2 + s) * h * T[i] + (3 * s2 - 2 * s3) * Y[i + 1] + (s3 - s2) * h * T[i + 1]; };
    const K = (this.to - this.from) * N, P: THREE.Vector3[] = []; const t0 = c.getTangent(0); for (let i = 0; i <= K; i++) { const s = dist(this.from + i / N); P.push(s < 0 ? c.getPoint(0).addScaledVector(t0, s) : c.getPoint(inv(s))); }
    const roll = (b: number) => { for (let i = 1; i < ROLL.length; i++) if (b < ROLL[i][0]) { const [a, x] = ROLL[i - 1], [d, y] = ROLL[i]; return x + (y - x) * smooth(a, d, b); } return ROLL[ROLL.length - 1][1]; };
    const up = new THREE.Vector3(0, 1, 0), tan = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(K, i + 1)], q = b.clone().sub(a); return q.lengthSq() > 1e-8 ? q.normalize() : new THREE.Vector3(0, 0, 1); }), bank: number[] = []; let ref = new THREE.Vector3().crossVectors(tan[0], up).normalize();
    for (let i = 0; i <= K; i++) { const a = tan[Math.max(0, i - 4)], b = tan[Math.min(K, i + 4)]; bank.push(clamp(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) * 1.05, -0.5, 0.5)); this.speed.push(P[Math.min(K, i + 1)].distanceTo(P[Math.max(0, i - 1)]) * N * 0.5); }
    for (let i = 0; i <= K; i++) { let bk = 0, wt = 0; for (let j = -10; j <= 10; j++) { const q = 11 - Math.abs(j); bk += bank[clamp(i + j, 0, K)] * q; wt += q; } const t = tan[i], side = new THREE.Vector3().crossVectors(t, up); const flat = side.length(); if (flat > 0.05) { side.normalize(); ref = ref.lerp(side, 0.35).addScaledVector(t, -ref.dot(t)).normalize(); } else ref = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(); const r = ref.clone(), u = new THREE.Vector3().crossVectors(r, t).normalize(), a = bk / wt + roll(this.from + i / N) * Math.PI * 2, C = Math.cos(a), Z = Math.sin(a); const r2 = r.clone().multiplyScalar(C).addScaledVector(u, -Z), u2 = u.clone().multiplyScalar(C).addScaledVector(r, Z); this.F.push({ p: P[i], t, r: r2, u: u2 }); }
  }
  /** Position and orientation at any beat. */
  at(b: number, o: Frame) { const x = clamp((b - this.from) * N, 0, this.F.length - 1.001), i = Math.floor(x), k = x - i, A = this.F[Math.max(0, i - 1)], a = this.F[i], c = this.F[i + 1], d = this.F[Math.min(this.F.length - 1, i + 2)]; const k2 = k * k, k3 = k2 * k, w0 = -0.5 * k3 + k2 - 0.5 * k, w1 = 1.5 * k3 - 2.5 * k2 + 1, w2 = -1.5 * k3 + 2 * k2 + 0.5 * k, w3 = 0.5 * k3 - 0.5 * k2; o.p.set(0, 0, 0).addScaledVector(A.p, w0).addScaledVector(a.p, w1).addScaledVector(c.p, w2).addScaledVector(d.p, w3); o.t.lerpVectors(a.t, c.t, k).normalize(); o.r.lerpVectors(a.r, c.r, k).normalize(); o.u.crossVectors(o.r, o.t).normalize(); return o; }
  /** A point beside, above and along the track. */
  spot(b: number, x: number, y: number, o: THREE.Vector3) { const f = this.at(b, TMP); return o.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); }
  /** The beat that lies `d` metres behind (or, negative, ahead). */
  back(b: number, d: number) { const s = d > 0 ? -0.04 : 0.04; let left = Math.abs(d), q = Math.min(b, BEATS); for (let i = 0; i < 160; i++) { const m = Math.max(0.05, this.v(q) * 0.04); if (m >= left) return q + (s * left) / m; left -= m; q += s; if ((q > BEATS && d < 0) || q < this.from) return q; } return q; }
  v(b: number) { return this.speed[Math.round(clamp((b - this.from) * N, 0, this.speed.length - 1))]; }
}
const TMP = frame();
