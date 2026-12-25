import * as THREE from 'three';
import type { Kit } from './Kit';
import { TAU, Rng } from '../core/rng';
import { addCollider, CASTLE, groundHeight, ICE_Y, needsViaduct, TRACK, TRACK_LEN } from './Layout';

const LS = 0xd9d0c0, LD = 0xb9b0a2;
export const CATHEDRAL = { x: 34, z: -91, ry: Math.atan2(-34, 91) };
export const CLOCK = { x: -43, z: -70, ry: Math.atan2(43, 70), y: 21.2 };

function spire(k: Kit, x: number, y: number, z: number, r: number, h: number, seg = 8, c = 0x55606e) {
  k.cone('roof', r, h, x, y, z, { c, ry: Math.PI / seg }, seg);
  const g = new Rng(Math.round(x * 91 + z * 17 + 999)); // snow clinging in patches
  for (let i = 0; i < 3; i++) { const t = 0.02 + i * 0.27, q = 1 - t; k.cone('snow', r * q * 1.03, h * 0.17, x, y + h * t, z, { ry: Math.PI / seg + g.range(-0.05, 0.05), rx: g.range(-0.012, 0.012) }, seg); }
  k.cyl('gold', 0.05, 0.03, 1.8, x, y + h + 0.6, z, { c: 0xe0b050 }, 6).box('gold', 0.75, 0.09, 0.09, x, y + h + 1.0, z, { c: 0xe0b050 }).ball('gold', 0.17, x, y + h + 0.05, z, { c: 0xe0b050 }, 10);
}
export function cathedral(k: Kit) {
  const { x, z, ry } = CATHEDRAL; k.push(x, groundHeight(x, z), z, ry);
  const W = 15, L = 34, H = 14; k.slab('stone', 26, 1.4, L + 14, 0, -0.9, -3, { c: LD }); for (let i = 0; i < 4; i++) k.slab('stone', 15 - i, 0.24, 6 - i * 0.9, 0, -0.1 + i * 0.2, L / 2 + 3.2, { c: LD });
  k.slab('stone', W, H, L, 0, 0.4, -3, { c: LS }); k.slab('stone', W + 9, 6.6, L - 5, 0, 0.4, -4, { c: LS });
  // aisle roofs, nave roof
  for (const s of [-1, 1]) { k.box('roof', 5.3, 0.25, L - 4.4, s * (W / 2 + 2.3), 8.0, -4, { rz: -s * 0.42, c: 0x66707c }); k.box('snow', 5.4, 0.35, L - 4.2, s * (W / 2 + 2.3), 8.26, -4, { rz: -s * 0.42 }); k.icicles(-L / 2, L / 2 - 6, 7.0, s * (W / 2 + 4.6), 'z', 40); }
  k.plate('stone', [[-W / 2, 0], [W / 2, 0], [0, 9]], L - 0.1, 0, H + 0.3, -3, { c: LS }); for (const s of [-1, 1]) k.box('roof', 12.1, 0.3, L + 0.8, s * 4, H + 4.7, -3, { rz: -s * 0.876, c: 0x66707c }); k.snowGable(8.1, 9.7, L + 0.9, 0.5, 0, H + 0.02, -3);
  for (let i = 0; i < 6; i++) {
    const q = -3 + ((i + 0.5) / 6 - 0.5) * (L - 5); for (const s of [-1, 1]) {
      k.lancet(1.7, 4.2, s * W / 2, 9.2, q, (s * Math.PI) / 2); k.lancet(1.9, 3.8, s * (W / 2 + 4.5), 2.2, q, (s * Math.PI) / 2);
      const b = q + (L - 5) / 12; k.slab('stone', 1.7, 8.6, 0.95, s * (W / 2 + 5.1), 0.4, b, { c: LD }); k.cone('stone', 0.62, 2.6, s * (W / 2 + 5.4), 9.0, b, { ry: Math.PI / 4, c: LS }, 4); k.snowTop(1.7, 1.0, 0.25, s * (W / 2 + 4.7), 9.0, b);
      k.beam('stone', [s * (W / 2 + 5), 8.2, b], [s * (W / 2 + 0.1), 12.6, b], 0.5, 0.8, { c: LS }); k.beam('snow', [s * (W / 2 + 5), 8.65, b], [s * (W / 2 + 0.1), 13.05, b], 0.24, 0.8); k.slab('stone', 0.6, H, 0.8, s * (W / 2 + 0.2), 0.4, b, { c: LD });
    }
  }
  // west front
  const F = L / 2 - 3; k.slab('stone', 9, H + 3, 1.4, 0, 0.4, F + 0.6, { c: LS }); k.plate('stone', [[-4.6, 0], [4.6, 0], [0, 7]], 1.4, 0, H + 3.3, F + 0.6, { c: LS }); for (const s of [-1, 1]) { k.box('stone', 8.6, 0.35, 1.9, s * 2.35, H + 6.9, F + 0.6, { rz: -s * 0.99, c: LD }); k.box('snow', 8.7, 0.28, 1.9, s * 2.5, H + 7.15, F + 0.6, { rz: -s * 0.99 }); }
  const rose = new THREE.CircleGeometry(3.0, 40), uv = rose.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) * 0.5, uv.getY(i)); k.geo('stained', rose, 0, 13.2, F + 1.36); k.torus('stone', 3.15, 0.26, 0, 13.2, F + 1.4, { c: LS }, 48); k.torus('stone', 1.85, 0.1, 0, 13.2, F + 1.44, { c: LS }, 40); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.beam('stone', [Math.cos(a) * 0.5, 13.2 + Math.sin(a) * 0.5, F + 1.42], [Math.cos(a) * 3.05, 13.2 + Math.sin(a) * 3.05, F + 1.42], 0.1, 0.12, { c: LS }); }
  for (let i = 0; i < 9; i++) { k.lancet(0.62, 1.7, (i - 4) * 0.95, 7.7, F + 1.3, 0); }
  for (let q = 0; q < 5; q++) { const w = 4.3 - q * 0.5, h = 6.2 - q * 0.45, zz = F + 2.3 - q * 0.22; const s = h - w * 0.75; for (const e of [-1, 1]) { k.cyl('stone', 0.15, 0.15, s, e * w / 2, 0.8 + s / 2, zz, { c: q % 2 ? LD : LS }, 8); let p: [number, number, number] = [e * w / 2, 0.8 + s, zz]; for (let i = 1; i <= 6; i++) { const t = (i / 6) * Math.PI / 2, n: [number, number, number] = [e * (w / 2) * Math.cos(t) * 1.0, 0.8 + s + w * 0.75 * Math.sin(t), zz]; k.beam('stone', p, n, 0.27, 0.27, { c: q % 2 ? LD : LS }); p = n; } } }
  k.box('wood', 2.2, 3.4, 0.2, 0, 2.5, F + 1.35, { c: 0x6a3d22 }); k.lancet(2.1, 1.9, 0, 4.2, F + 1.36, 0); k.wreath(0.55, -0.6, 3.1, F + 1.52); k.wreath(0.55, 0.6, 3.1, F + 1.52); k.light(0, 3, F + 3, 0xffa450, 4, 20, 0); k.light(0, 13, F + 3, 0xff8840, 1.6, 26, 0);
  for (const s of [-1, 1]) { k.lantern(s * 2.9, 2.6, F + 2.7, 1, 1.6, 14); }
  // twin towers
  for (const s of [-1, 1]) {
    const tx = s * 8.1, w = 7; let y = 0.4; const st = [9.4, 8.6, 7.4]; for (let q = 0; q < 3; q++) {
      const ww = w - q * 0.5; k.slab('stone', ww, st[q], ww, tx, y, F, { c: LS }); k.box('stone', ww + 0.5, 0.4, ww + 0.5, tx, y + st[q], F, { c: LD }); k.snowTop(ww + 0.5, ww + 0.5, 0.2, tx, y + st[q] + 0.18, F);
      for (const e of [-1, 1]) for (const f of [-1, 1]) { k.slab('stone', 1.0, st[q] * 0.96, 1.0, tx + e * ww / 2, y, F + f * ww / 2, { c: LD }); k.cone('stone', 0.6, 1.9, tx + e * ww / 2, y + st[q] * 0.96, F + f * ww / 2, { ry: Math.PI / 4, c: LS }, 4); }
      for (let f = 0; f < 4; f++) { const a = (f * Math.PI) / 2, d = ww / 2; for (const e of q === 0 ? [0] : [-1, 1]) k.lancet(q ? 1.2 : 1.9, st[q] * 0.62, tx + Math.sin(a) * d + Math.cos(a) * e * 1.15, y + st[q] * 0.17, F + Math.cos(a) * d - Math.sin(a) * e * 1.15, a); }
      y += st[q];
    }
    for (const e of [-1, 1]) for (const f of [-1, 1]) spire(k, tx + e * 2.8, y + 0.3, F + f * 2.8, 0.62, 3.4, 6); spire(k, tx, y + 0.2, F, 3.0, 13.5, 8);
  }
  spire(k, 0, H + 8.5, -9, 1.1, 8, 8); k.string([-8, 9.6, F + 4.2], [8, 9.6, F + 4.2], 1.3, 0.5, 0, 0.9);
  const c = k.world(0, 0, -3); addCollider(c.x, c.z, 21, 38); k.lf.shadeRect(c.x, c.z, 24, 38, ry, 0.9); k.pop();
}

/** Clock tower: the hands show the visitor's own local time. */
export function clockTower(k: Kit) {
  const { x, z, ry, y: cy } = CLOCK, gy = groundHeight(x, z); k.push(x, gy, z, ry);
  k.slab('stone', 8.6, 1.4, 8.6, 0, -0.7, 0, { c: LD }).slab('stone', 6.6, 17, 6.6, 0, 0.5, 0, { c: 0xd6c3a4 });
  for (const e of [-1, 1]) for (const f of [-1, 1]) for (let i = 0; i < 15; i++) k.box('stone', i % 2 ? 1.1 : 0.8, 1.04, i % 2 ? 0.8 : 1.1, e * 3.0, 1.1 + i * 1.12, f * 3.0, { c: LD });
  for (const y of [5.8, 11.6, 17.4]) { k.box('stone', 7.4, 0.42, 7.4, 0, y, 0, { c: LD }); k.snowTop(7.4, 7.4, 0.14, 0, y + 0.2, 0); }
  k.slab('stone', 6.9, 7.6, 6.9, 0, 17.5, 0, { c: 0xe0cfb0 }); k.box('stone', 8.0, 0.5, 8.0, 0, 25.3, 0, { c: LD });
  for (let f = 0; f < 4; f++) {
    const a = (f * Math.PI) / 2; k.push(0, 0, 0, a);
    k.geo('glow', new THREE.CircleGeometry(1.95, 48), 0, cy, 3.5, { c: 0xffe2a6, k: 0.95 }); k.torus('gold', 2.05, 0.16, 0, cy, 3.52, { c: 0xe0b050 }, 48); k.torus('gold', 1.5, 0.025, 0, cy, 3.52, { c: 0x6a4a18 }, 48);
    for (let i = 0; i < 60; i++) { const q = (i / 60) * TAU, m = i % 5 === 0; k.box('iron', m ? 0.11 : 0.03, m ? 0.34 : 0.12, 0.02, Math.sin(q) * (m ? 1.68 : 1.8), cy + Math.cos(q) * (m ? 1.68 : 1.8), 3.53, { rz: -q, c: 0x16110c }); }
    for (const y of [1.6, 7.3, 13.2]) k.win(1.1, 2.3, 0, y + 1.4, 3.3, 0, { frame: 0x5b4632, light: y < 2 ? 1.4 : 0 }); k.wreath(0.7, 0, 16.2, 3.45);
    for (const s of [-1, 1]) k.cyl('stone', 0.24, 0.2, 3.3, s * 2.9, 27.2, 2.9, { c: LS }, 10); for (let i = 0; i < 3; i++) k.cyl('stone', 0.13, 0.11, 3.2, (i - 1) * 1.45, 27.2, 3.1, { c: LS }, 8); k.string([-3.4, 25.0, 4.05], [3.4, 25.0, 4.05], 0.5, 0.36, 0, 0.8, false); k.pop();
  }
  k.geo('gold', new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.5, -0.5], [0.8, -1.2], [1.15, -1.6]].map((p) => new THREE.Vector2(p[0], p[1])), 20), 0, 28.4, 0, { c: 0xc8923c }); k.ball('glow', 0.35, 0, 27.6, 0, { c: 0xffb760, k: 3 }, 8); k.box('stone', 7.6, 0.5, 7.6, 0, 29.0, 0, { c: LD }); k.snowTop(7.8, 7.8, 0.35, 0, 29.2, 0);
  k.cone('roof', 5.2, 7.2, 0, 29.2, 0, { ry: Math.PI / 4, c: 0x4f6a60 }, 4); k.cone('snow', 5.3, 1.7, 0, 29.24, 0, { ry: Math.PI / 4 }, 4); spire(k, 0, 35.4, 0, 0.85, 3.6, 8, 0x4f6a60);
  addCollider(x, z, 5.6, 36); k.lf.shadeRect(x, z, 7, 7, ry, 0.9); k.light(0, 20, 5, 0xffc070, 1.2, 22); k.pop();
}
export function clockHands() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x140e08, roughness: 0.4, metalness: 0.6 }), hs: THREE.Object3D[] = [], ms: THREE.Object3D[] = [];
  g.position.set(CLOCK.x, groundHeight(CLOCK.x, CLOCK.z) + CLOCK.y, CLOCK.z); g.rotation.y = CLOCK.ry;
  for (let f = 0; f < 4; f++) { const s = new THREE.Group(); s.rotation.y = (f * Math.PI) / 2; for (const [l, w, a] of [[1.05, 0.17, hs], [1.55, 0.1, ms]] as [number, number, THREE.Object3D[]][]) { const h = new THREE.Group(), b = new THREE.Mesh(new THREE.ConeGeometry(w, l, 4), m); b.scale.z = 0.25; b.position.y = l / 2 - 0.12; h.add(b); h.position.z = 3.6 + w * 0.2; s.add(h); a.push(h); } g.add(s); }
  return { group: g, update() { const d = new Date(), mi = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + mi / 60; hs.forEach((o) => (o.rotation.z = -(h / 12) * TAU)); ms.forEach((o) => (o.rotation.z = -(mi / 60) * TAU)); } };
}

/** Stone arch bridge centred at x,z with its deck running along local x. */
export function bridge(k: Kit, x: number, z: number, ry: number, span: number, w: number, rise: number) {
  k.push(x, 0, z, ry); const N = 26, yy = (t: number) => 0.15 + rise * Math.sin(t * Math.PI), X = (t: number) => (t - 0.5) * span;
  const pts: [number, number][] = [[-span / 2, -2]]; for (let i = 0; i <= N; i++) pts.push([X(i / N), yy(i / N) - 0.05]); pts.push([span / 2, -2]); const ar = span * 0.36; pts.push([ar, -2]); for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; pts.push([Math.cos(a) * ar, -1.6 + Math.sin(a) * (rise + 1.15)]); } pts.push([-ar, -2]);
  k.plate('stone', pts, w, 0, 0, 0, { c: 0xc4bcae });
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI; for (const s of [-1, 1]) k.box('stone', 0.52, 0.75, 0.24, Math.cos(a) * (ar + 0.28), -1.6 + Math.sin(a) * (rise + 1.42), s * (w / 2 + 0.05), { rz: a - Math.PI / 2, c: i % 2 ? 0xd8d0c0 : 0xb4ab9c }); }
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, a = Math.atan2(yy((i + 1) / N) - yy(i / N), span / N), l = span / N / Math.cos(a) + 0.04; k.box('snow', l, 0.12, w - 0.8, X(t), yy(t), 0, { rz: a }); for (const s of [-1, 1]) { k.box('stone', l, 0.95, 0.38, X(t), yy(t) + 0.42, s * (w / 2 - 0.15), { rz: a, c: 0xc0b8aa }); k.box('stone', l, 0.13, 0.54, X(t), yy(t) + 0.94, s * (w / 2 - 0.15), { rz: a, c: 0xd6cdbd }); k.box('snow', l, 0.15, 0.48, X(t), yy(t) + 1.06, s * (w / 2 - 0.15), { rz: a }); } }
  for (const t of [0.02, 0.5, 0.98]) for (const s of [-1, 1]) { k.slab('stone', 0.75, 1.5, 0.75, X(t), yy(t) - 0.2, s * (w / 2 - 0.15), { c: 0xc8c0b0 }); k.lantern(X(t), yy(t) + 1.4, s * (w / 2 - 0.15), 1.05, 2.0, 16); }
  for (const s of [-1, 1]) for (const [a, b] of [[0.02, 0.5], [0.5, 0.98]]) k.string([X(a), yy(a) + 1.35, s * (w / 2 + 0.12)], [X(b), yy(b) + 1.35, s * (w / 2 + 0.12)], 0.5, 0.35, 0, 0.8, false);
  k.icicles(-ar, ar, -0.1 + rise * 0.55, w / 2 + 0.02, 'x', 0); k.pop();
}

/** Railway viaducts, embankment walls, rails and sleepers. */
export function railway(k: Kit) {
  const n = Math.round(TRACK_LEN / 10.5), seg = TRACK_LEN / n, P: { p: THREE.Vector3; v: boolean }[] = []; for (let i = 0; i <= n; i++) { const p = TRACK.getPointAt((i % n) / n); P.push({ p, v: needsViaduct(p) }); }
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1], d = b.p.clone().sub(a.p), L = Math.hypot(d.x, d.z), ry = Math.atan2(-d.z, d.x), slope = Math.atan2(d.y, L), top = -0.35;
    const mx = (a.p.x + b.p.x) / 2, mz = (a.p.z + b.p.z) / 2, my = (a.p.y + b.p.y) / 2;
    if (a.v || b.v) {
      k.push(mx, my, mz, ry); const R = L / 2 - 1.15, sp = -1.5, h0 = 9;
      const pts: [number, number][] = [[-L / 2 - 0.1, -h0], [-L / 2 - 0.1, top], [L / 2 + 0.1, top], [L / 2 + 0.1, -h0], [R, -h0], [R, sp - R]]; for (let q = 1; q < 14; q++) { const t = (q / 14) * Math.PI; pts.push([Math.cos(t) * R, sp - R + Math.sin(t) * R]); } pts.push([-R, sp - R], [-R, -h0]);
      k.plate('stone', pts, 4.6, 0, 0, 0, { rz: slope, c: 0xb9b1a4 }); k.slab('stone', 2.7, 14, 5.3, -L / 2, -16.5, 0, { c: 0xa9a194 }); k.box('stone', 2.9, 0.4, 5.6, -L / 2, sp - R, 0, { c: 0xd0c8b8 });
      for (let q = 0; q <= 12; q++) { const t = (q / 12) * Math.PI; for (const s of [-1, 1]) k.box('stone', 0.5, 0.85, 0.2, Math.cos(t) * (R + 0.35), sp - R + Math.sin(t) * (R + 0.35), s * 2.34, { rz: t - Math.PI / 2, c: q % 2 ? 0xd2cabb : 0xa8a092 }); }
      for (const s of [-1, 1]) { k.box('stone', L + 0.2, 0.75, 0.34, 0, 0.1, s * 2.35, { rz: slope, c: 0xc0b8aa }); k.box('snow', L + 0.2, 0.18, 0.5, 0, 0.52, s * 2.35, { rz: slope }); }
      for (let q = 0; q < 9; q++) for (const s of [-1, 1]) k.cone('ice', 0.06, k.rng.range(0.3, 1.1), k.rng.range(-L / 2, L / 2), top - 0.2, s * 2.42, { rx: Math.PI }, 5);
      if (i % 2 === 0) for (const s of [-1, 1]) { k.cyl('iron', 0.06, 0.05, 2.1, -L / 2, 1.4, s * 2.35, { c: 0x1c1c22 }, 8); k.lantern(-L / 2, 2.4, s * 2.35, 0.75, 1.2, 12); }
      k.pop();
    } else { k.push(mx, my, mz, ry); k.box('stone', L + 0.4, 0.8, 4.4, 0, -0.72, 0, { rz: slope, c: 0x8a867e }); k.pop(); }
    void seg;
  }
  // rails
  const S = 900, g = new THREE.Group(), pos: number[] = [], nor: number[] = [], idx: number[] = [], up = new THREE.Vector3(0, 1, 0);
  for (const s of [-1, 1]) { const b0 = pos.length / 3; for (let i = 0; i <= S; i++) { const p = TRACK.getPointAt((i % S) / S), t = TRACK.getTangentAt((i % S) / S), r = new THREE.Vector3().crossVectors(t, up).normalize(); for (const [o, y, nx, ny] of [[-0.05, 0, -1, 0], [-0.05, 0.16, -0.5, 1], [0.05, 0.16, 0.5, 1], [0.05, 0, 1, 0]]) { const q = p.clone().addScaledVector(r, s * 0.72 + o); pos.push(q.x, q.y + y - 0.08, q.z); nor.push(r.x * nx, ny, r.z * nx); } if (i < S) for (let e = 0; e < 3; e++) { const a = b0 + i * 4 + e; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); rg.setIndex(idx);
  const N = Math.round(TRACK_LEN / 0.85), sm: THREE.Matrix4[] = []; for (let i = 0; i < N; i++) { const p = TRACK.getPointAt(i / N), t = TRACK.getTangentAt(i / N); sm.push(new THREE.Matrix4().makeRotationY(Math.atan2(t.x, t.z)).setPosition(p.x, p.y - 0.16, p.z)); }
  return { group: g, rail: rg, sleepers: sm };
}

export function castle(k: Kit) {
  const y = groundHeight(CASTLE.x, CASTLE.y); k.push(CASTLE.x, y - 1, CASTLE.y, Math.atan2(-CASTLE.x, -CASTLE.y) + 0.25, 1.15); const c = 0xcfcbd0, rf = 0x3f5a86;
  const tower = (x: number, z: number, r: number, h: number, roof: number, by = -14) => { k.cyl('stone', r * 1.06, r, h - by, x, (h + by) / 2, z, { c }, 14); k.cyl('stone', r * 1.05, r * 1.22, 1.6, x, h + 0.4, z, { c }, 14); k.cyl('stone', r * 1.22, r * 1.22, 1.2, x, h + 1.8, z, { c }, 14); k.cone('roof', r * 1.42, roof, x, h + 2.3, z, { c: rf }, 14); k.cone('snow', r * 1.46, roof * 0.24, x, h + 2.34, z, {}, 14); k.cone('snow', r * 0.8, roof * 0.2, x, h + 2.3 + roof * 0.46, z, {}, 14); k.cyl('gold', 0.08, 0.05, 2.4, x, h + 3.2 + roof, z, { c: 0xe0b050 }, 5); for (let i = 0; i < Math.max(2, h / 6); i++) for (const a of [-0.7, 0.1, 0.9]) k.box('glow', 0.75, 1.7, 0.2, x + Math.sin(a + i) * r * 1.02, h - 3 - i * 5, z + Math.cos(a + i) * r * 1.02, { ry: a + i, c: 0xffb45a, k: 1.9 }); };
  k.slab('stone', 26, 17, 18, 0, -8, -2, { c }); k.slab('stone', 15, 15, 14, 0, 9, -3, { c }); for (const s of [-1, 1]) k.box('roof', 11, 0.5, 15, s * 3.9, 27.6, -3, { rz: -s * 0.85, c: rf }); k.snowGable(8, 8.4, 15.4, 0.7, 0, 23.7, -3); k.plate('stone', [[-7.4, 0], [7.4, 0], [0, 8]], 13.8, 0, 23.8, -3, { c });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) k.lancet(1.3, 3.2, (i - 3) * 2.0, 11.5 + j * 5.6, 4.05, 0); for (let i = 0; i < 9; i++) k.box('glow', 0.8, 1.9, 0.2, (i - 4) * 2.7, 2.5, 7.1, { c: 0xffb45a, k: 1.8 });
  tower(-12, 7, 3.2, 17, 10); tower(12, 7, 3.2, 17, 10); tower(-8, -8, 3.4, 33, 14); tower(8.5, -7, 2.8, 27, 12); tower(0, -10, 4.0, 41, 18); tower(-17, -5, 2.6, 14, 8); tower(17.5, -6, 2.6, 13, 8); tower(3.4, 5, 1.5, 28, 8, 12); tower(-3.6, 5, 1.5, 24, 7, 12);
  for (let i = 0; i < 9; i++) k.box('stone', 1.2, 1.2, 1, (i - 4) * 3, 9.6, 7, { c }); k.pop();
}
export { ICE_Y };
