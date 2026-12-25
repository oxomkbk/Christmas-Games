import * as THREE from 'three';
import { VP } from '../core/view';
import type { App } from '../App';
import { U } from '../core/shared';
import { clamp } from '../core/rng';
import { groundHeight } from '../world/Layout';
import { TREE, treeRadius } from '../world/Tree';

export type Zone = { kind: 'sky' | 'tree' | 'ground'; p: THREE.Vector3; h: number; a: number };
const TINT = ['#ffc060', '#ff7a90', '#7cc8ff', '#b48cff', '#6dffb8', '#ffd98a'];

/** The whole picture is an instrument: tap, hold, draw or drag anywhere. */
export class Play {
  private ray = new THREE.Raycaster(); private path: THREE.Vector3[] = []; private zone: Zone | null = null; private t0 = 0; private down = false; private len = 0; private sx = 0; private sy = 0; private pow = 0; private ptrGoal = 0; private hint = 0; private ci = 0;
  orbit = 0; lift = 0; private vo = 0; private vl = 0; private tint = new THREE.Color(TINT[0]); used = false;
  constructor(private app: App) {}
  /** What lies under a screen position. */
  at(x: number, y: number): Zone {
    const c = this.app.cam; this.ray.setFromCamera(new THREE.Vector2(((x - VP.x) / VP.w) * 2 - 1, -((y - VP.y) / VP.h) * 2 + 1), c); const o = this.ray.ray.origin, d = this.ray.ray.direction, p = new THREE.Vector3();
    for (let s = 1; s < 260; s += Math.max(1.1, s * 0.016)) { p.copy(o).addScaledVector(d, s); if (p.y > 0 && p.y < TREE.top + 1 && Math.hypot(p.x, p.z) < treeRadius(Math.max(p.y, TREE.base)) * 1.03) return { kind: 'tree', p, h: clamp((p.y - 2) / 40), a: Math.atan2(p.x, p.z) }; if (p.y < Math.max(-0.3, groundHeight(p.x, p.z))) return { kind: 'ground', p, h: 0, a: 0 }; }
    return { kind: 'sky', p: o.clone().addScaledVector(d, 205), h: 0, a: 0 };
  }
  start(x: number, y: number) { this.down = true; this.app.quiet(6); this.sx = x; this.sy = y; this.len = 0; this.t0 = this.app.time; this.path = []; this.pow = 0; this.zone = this.at(x, y); if (this.zone.kind === 'sky') this.path.push(this.zone.p.clone()); this.vo = 0; return this.zone; }
  move(x: number, y: number, dx: number, dy: number) {
    this.glow(x, y); if (!this.down || !this.zone) return; this.len += Math.hypot(dx, dy);
    if (this.zone.kind === 'sky') { if (this.len < 9) return; const z = this.at(x, y), p = z.kind === 'sky' ? z.p : this.ray.ray.origin.clone().addScaledVector(this.ray.ray.direction, 205), l = this.path[this.path.length - 1]; if (l.distanceTo(p) > 1.5 && this.path.length < 900) { const n = Math.min(12, Math.ceil(l.distanceTo(p) / 2)); for (let i = 1; i <= n; i++) { const q = l.clone().lerp(p, i / n); this.path.push(q); const c = new THREE.Color().setHSL((this.path.length * 0.004) % 1, 1, 0.62); this.app.magic.puff(q, 6, 0.8, [c.r * 1.8, c.g * 1.8, c.b * 1.8], 3.6, 9); } if (this.path.length % 9 < n) this.app.sound.note((this.ci++ >> 1) % 12); } }
    else if (this.app.canOrbit) { const k = 0.0052; this.vo = -dx * k * 60; this.orbit -= dx * k; this.vl = dy * 0.16 * 60 * 0.5; this.lift = clamp(this.lift + dy * 0.11, -4, 62); }
  }
  /** Returns true when the gesture was used up here. */
  end(x: number, y: number): boolean {
    if (!this.down || !this.zone) return false; this.down = false; const a = this.app, z = this.zone, held = a.time - this.t0, col = TINT[this.ci++ % TINT.length]; a.spec.orb.visible = false; const p = this.pow; this.pow = 0; U.uPtrCol.value.copy(this.tint);
    if (z.kind === 'sky') {
      if (this.len < 9 && held < 0.42 && a.touchAt(x, y, true)) return true;
      if (this.len > 70 && this.path.length > 10) { a.fw.shape(this.thin(this.path, 150)); a.spec.halo(this.path[Math.floor(this.path.length / 2)], '#ffd9a0', 70); a.spec.wave(0, 0, '#ffb070', 1.7); a.sound.impact(0.7); a.punch(4); }
      else if (held > 0.42) { a.fw.mega(z.p, p); a.spec.halo(z.p, '#fff0d0', 70 + 90 * p); a.spec.halo(z.p, col, 40 + 60 * p); a.spec.wave(z.p.x * 0.3, z.p.z * 0.3, col, 2.2 + 2.6 * p, 70); a.sound.impact(0.6 + 0.6 * p); a.hop(0.7 + 0.5 * p); a.punch(5 + 8 * p); }
      else { const T = ['chrysanthemum', 'peony', 'multi', 'willow', 'ring', 'heart', 'star', 'snowflake', 'glitter', 'palm'] as const, tn = ['gold', 'rose', 'ice', 'violet', 'green', 'red', 'champagne'] as const; a.fw.burst(T[this.ci % 10], z.p, 0.95, tn[(this.ci * 3) % 7], 'white'); a.spec.halo(z.p, col, 34); a.punch(1.6); }
      this.used = true; return true;
    }
    if (this.len > 7) return true; if (a.touchAt(x, y)) { if (z.kind === 'tree') this.ripple(z, col); return true; }
    if (z.kind === 'tree') { this.ripple(z, col); a.sound.chime(this.ci); return true; }
    a.spec.wave(z.p.x, z.p.z, col, 3.6, 34); a.hop(0.9); const c = new THREE.Color(col); a.magic.puff(z.p.clone().setY(z.p.y + 0.3), 150, 9, [c.r * 1.4, c.g * 1.4, c.b * 1.4], 1.9); a.magic.puff(z.p.clone().setY(z.p.y + 0.2), 90, 5, [0.9, 1, 1.2], 1.4); a.sound.note(this.ci % 9); a.sound.whoosh(0.08); this.used = true; return true;
  }
  cancel() { this.down = false; this.app.spec.orb.visible = false; }
  private ripple(z: Zone, col: string) { const a = this.app, c = new THREE.Color(col); a.spec.touchTree(z.h, z.a); a.hop(0.75); a.magic.puff(z.p.clone().multiplyScalar(1.03), 120, 7, [c.r * 1.5, c.g * 1.5, c.b * 1.5], 2); this.used = true; }
  private thin(p: THREE.Vector3[], n: number) { if (p.length <= n) return p; return Array.from({ length: n }, (_, i) => p[Math.floor((i / (n - 1)) * (p.length - 1))]); }
  private lastP = new THREE.Vector3();
  /** The pointer carries a lantern of its own: it lights whatever it passes and sheds sparks. */
  glow(x: number, y: number) { const z = this.at(x, y), p = z.p; if (z.kind === 'ground') p.y += 2.2; else if (z.kind === 'tree') p.addScaledVector(this.ray.ray.direction, -1.8); else p.copy(this.ray.ray.origin).addScaledVector(this.ray.ray.direction, 62); const d = p.distanceTo(this.lastP); if (d < 45) for (let i = 0; i < Math.min(4, d / 1.6); i++) this.app.magic.puff(this.lastP.clone().lerp(p, i / 4), 2, 0.8, [1.3, 0.85, 0.4], 1.1); this.lastP.copy(p); U.uPtr.value.set(p.x, p.y, p.z, U.uPtr.value.w); this.ptrGoal = z.kind === 'sky' ? 0.5 : 2.6; }
  off() { this.ptrGoal = 0; }
  update(dt: number) {
    const a = this.app, w = U.uPtr.value; w.w += (this.ptrGoal - w.w) * (1 - Math.exp(-dt * 6)); this.ptrGoal *= Math.exp(-dt * 0.5);
    if (this.down && this.zone?.kind === 'sky' && this.len < 9) { const h = a.time - this.t0; if (h > 0.28) { this.pow = clamp((h - 0.28) / 1.9); const o = a.spec.orb; o.visible = true; o.position.copy(this.zone.p); a.spec.orbU.uP.value = this.pow; const v = new THREE.Vector3().randomDirection().multiplyScalar(20 + 20 * this.pow); a.magic.puff(this.zone.p.clone().add(v), 4, 2, [1.4, 0.9, 0.5], 0.7, 8); if (Math.floor(this.pow * 12) !== Math.floor((this.pow - dt / 1.9) * 12)) a.sound.note(Math.floor(this.pow * 12)); } }
    if (!this.down) { this.orbit += this.vo * dt; this.vo *= Math.exp(-dt * 1.9); this.vl *= Math.exp(-dt * 3); } if (!a.canOrbit) { this.orbit *= Math.exp(-dt * 1.2); this.lift *= Math.exp(-dt * 1.2); } void this.hint; void this.sx; void this.sy;
  }
}
