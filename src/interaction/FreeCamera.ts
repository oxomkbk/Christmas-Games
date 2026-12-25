import * as THREE from 'three';
import { clamp } from '../core/rng';
import { colliders, groundHeight, ICE_Y } from '../world/Layout';
import { treeRadius } from '../world/Tree';
import type { View } from '../cinema/Director';

/** Weighted free flight with mouse, keyboard and touch, kept out of walls, ground and tree. */
export class FreeCamera {
  p = new THREE.Vector3(); private v = new THREE.Vector3(); yaw = 0; pitch = 0; private ty = 0; private tp = 0; fov = 55; private tf = 55; speed = 9; sens = 1; keys = new Set<string>(); stick = { x: 0, y: 0 }; lift = 0; walked = 0; private f = new THREE.Vector3();
  begin(v: View) { this.p.copy(v.p); this.v.set(0, 0, 0); const d = v.l.clone().sub(v.p).normalize(); this.yaw = this.ty = Math.atan2(-d.x, -d.z); this.pitch = this.tp = Math.asin(clamp(d.y, -1, 1)); this.fov = this.tf = clamp(v.fov + 8, 40, 62); }
  look(dx: number, dy: number) { const k = 0.0026 * this.sens * (this.fov / 55); this.ty -= dx * k; this.tp = clamp(this.tp - dy * k, -1.35, 1.35); }
  zoom(d: number) { this.tf = clamp(this.tf * Math.exp(d * 0.0011), 16, 72); }
  update(dt: number, o: View) {
    dt = Math.min(dt, 0.05); const s = 1 - Math.exp(-dt * 11); this.yaw += (this.ty - this.yaw) * s; this.pitch += (this.tp - this.pitch) * s; this.fov += (this.tf - this.fov) * (1 - Math.exp(-dt * 7)); const K = this.keys, a = (x: string, y: string) => (K.has(x) || K.has(y) ? 1 : 0);
    let mx = a('KeyD', 'ArrowRight') - a('KeyA', 'ArrowLeft') + this.stick.x, mz = a('KeyW', 'ArrowUp') - a('KeyS', 'ArrowDown') - this.stick.y; const my = a('KeyE', 'Space') - a('KeyQ', 'KeyC') + this.lift; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const run = K.has('ShiftLeft') || K.has('ShiftRight') ? 2.6 : 1, cp = Math.cos(this.pitch); this.f.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); const want = new THREE.Vector3(Math.cos(this.yaw) * mx, my, -Math.sin(this.yaw) * mx).addScaledVector(this.f, mz).multiplyScalar(this.speed * run); this.v.lerp(want, 1 - Math.exp(-dt * 3.4)); const old = this.p.clone(); this.p.addScaledVector(this.v, dt); this.collide(); const d = Math.hypot(this.p.x - old.x, this.p.z - old.z), g = Math.max(groundHeight(this.p.x, this.p.z), ICE_Y); this.walked = this.p.y < g + 2.6 ? d : 0; o.p.copy(this.p); o.l.copy(this.p).add(this.f); o.fov = this.fov;
  }
  private collide() {
    const p = this.p, r = Math.hypot(p.x, p.z); if (r > 640) { p.x *= 640 / r; p.z *= 640 / r; } p.y = Math.min(p.y, 320); const g = Math.max(groundHeight(p.x, p.z), ICE_Y) + 1.65; if (p.y < g) { p.y += (g - p.y) * 0.5; if (p.y < g - 0.4) p.y = g - 0.4; this.v.y = Math.max(0, this.v.y); }
    if (p.y < 48) { const R = (p.y < 3.2 ? 14.3 : treeRadius(p.y)) + 1.1, d = Math.hypot(p.x, p.z); if (d < R) { const k = R / Math.max(d, 0.01); p.x *= k; p.z *= k; } }
    for (const c of colliders) { if (p.y > c.h + 1.5 + groundHeight(c.x, c.z)) continue; const dx = p.x - c.x, dz = p.z - c.z, d2 = dx * dx + dz * dz, R = c.r + 0.7; if (d2 < R * R && d2 > 1e-4) { const d = Math.sqrt(d2); p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R; } }
  }
}
