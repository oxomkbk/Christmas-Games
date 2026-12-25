import * as THREE from 'three';
import { clamp, ease } from '../core/rng';

export type Key = [t: number, p: [number, number, number], look: [number, number, number], fov: number];
/** Smooth path through timed keys: C1 cubic interpolation, so speed never jumps at a key. */
export class KeyPath {
  dur: number; private m: number[][] = []; private v: number[][];
  constructor(public keys: Key[]) {
    this.dur = keys[keys.length - 1][0]; this.v = keys.map((k) => [...k[1], ...k[2], k[3]]); const n = keys.length, d = this.v[0].length;
    for (let i = 0; i < n; i++) { const m: number[] = []; for (let c = 0; c < d; c++) { if (i === 0 || i === n - 1) { m.push(0); continue; } const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], s0 = (this.v[i][c] - this.v[i - 1][c]) / h0, s1 = (this.v[i + 1][c] - this.v[i][c]) / h1; // monotone-limited: no overshoot
        m.push(s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1)); } this.m.push(m); }
  }
  at(t: number, o: View) { const K = this.keys; t = clamp(t, 0, this.dur); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], s = clamp((t - K[i][0]) / h), s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2, r: number[] = []; for (let q = 0; q < 7; q++) r.push(a * this.v[i][q] + b * h * this.m[i][q] + c * this.v[i + 1][q] + e * h * this.m[i + 1][q]); o.p.set(r[0], r[1], r[2]); o.l.set(r[3], r[4], r[5]); o.fov = r[6]; return o; }
}
export interface View { p: THREE.Vector3; l: THREE.Vector3; fov: number }
export const view = (): View => ({ p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 40 });

export interface Shot { id: string; zh: string; en: string; dur: number; path?: KeyPath; live?: (t: number, k: number, o: View) => void; dof?: [focus: number, strength: number]; onStart?: () => void }

/** Owns the camera. Every hand-over is either an eased flight or a film dissolve, never a jump. */
export class Director {
  cur = view(); private from = view(); private blendT = 1; private blendD = 1; private src: ((dt: number, o: View) => void) | null = null; private tmp = view(); private roll = 0; private q = new THREE.Quaternion(); private last = new THREE.Vector3(); private vel = new THREE.Vector3(); private e = new THREE.Euler(); private m = new THREE.Matrix4();
  /** Set to roll the camera with something; null keeps the horizon level. */
  up: THREE.Vector3 | null = null;
  dof = { focus: 60, strength: 0 }; wantDof: [number, number] = [60, 0]; bank = 1;
  constructor(private cam: THREE.PerspectiveCamera, private dissolve: (s: number) => void) {}
  /** Change what drives the camera. seconds = eased flight; cut = dissolve. */
  drive(src: (dt: number, o: View) => void, seconds = 3, cut = false) { if (cut) { this.dissolve(1.5); this.blendT = 1; } else { this.from.p.copy(this.cur.p); this.from.l.copy(this.cur.l); this.from.fov = this.cur.fov; this.blendT = 0; this.blendD = Math.max(seconds, 0.01); } this.src = src; }
  update(dt: number, raw = dt) {
    if (!this.src) return; this.src(dt, this.tmp); const o = this.cur; if (this.blendT < 1) { this.blendT = Math.min(1, this.blendT + raw / this.blendD); const k = ease(this.blendT); o.p.lerpVectors(this.from.p, this.tmp.p, k); // arc over the rooftops on long flights
      const d = this.from.p.distanceTo(this.tmp.p); if (d > 60) o.p.y += Math.sin(k * Math.PI) * Math.min(26, d * 0.10); o.l.lerpVectors(this.from.l, this.tmp.l, k); o.fov = this.from.fov + (this.tmp.fov - this.from.fov) * k; } else { o.p.copy(this.tmp.p); o.l.copy(this.tmp.l); o.fov = this.tmp.fov; }
    const c = this.cam; if (raw > 0) { this.vel.subVectors(o.p, this.last).divideScalar(raw); this.last.copy(o.p); }
    this.m.lookAt(o.p, o.l, this.up ?? c.up); this.q.setFromRotationMatrix(this.m); this.e.setFromQuaternion(this.q, 'YXZ'); const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.q), sp = clamp(this.vel.dot(right) / 26, -1, 1); this.roll += (-sp * 0.045 * this.bank - this.roll) * (1 - Math.exp(-raw * 1.4)); this.e.z = this.roll; if (this.up) { this.e.setFromQuaternion(this.q, 'YXZ'); this.roll = 0; }
    c.position.copy(o.p); c.quaternion.setFromEuler(this.e); const a = c.aspect, f = a < 1 ? o.fov * (1 + 0.34 * (1 - a)) : o.fov; if (Math.abs(c.fov - f) > 0.001) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    this.dof.focus += (this.wantDof[0] - this.dof.focus) * (1 - Math.exp(-raw * 2.4)); this.dof.strength += (this.wantDof[1] - this.dof.strength) * (1 - Math.exp(-raw * 2));
  }
}
