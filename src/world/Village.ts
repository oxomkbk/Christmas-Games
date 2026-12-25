import * as THREE from 'three';
import type { Kit } from './Kit';
import { Rng, TAU } from '../core/rng';
import { addCollider, groundHeight, roadDist, ROADS, TRACK, waterSdf } from './Layout';

type Style = 'timber' | 'chalet' | 'town';
interface H { w: number; d: number; floors: number; style: Style; shop?: [string, string]; lod?: number; seed: number }
const PLASTER = [0xf1e3c8, 0xe9d2ab, 0xdcc4a4, 0xe6d6cc, 0xcfb9a0, 0xd9b48a, 0xc9d0cc, 0xe0a987, 0xb9c4cf];
const SHUT = [0x2f5a3c, 0x7a1f22, 0x2c4a6a, 0x5a3b20, 0x3c5a56, 0x8a3b1e];
const BEAM = [0x4a2f1d, 0x3a2416, 0x5c3a22];

/** One house. The front looks along +z. */
export function house(k: Kit, o: H) {
  const r = new Rng(o.seed), wall = r.pick(PLASTER), beam = r.pick(BEAM), shut = r.pick(SHUT), lod = o.lod ?? 0;
  const chalet = o.style === 'chalet', timber = o.style === 'timber', fh = chalet ? 2.7 : 2.9, gh = o.shop ? 3.5 : 3.1;
  const old = k.rng; k.rng = r;
  const jet = timber ? 0.24 : chalet ? 0.12 : 0.05; let w = o.w, d = o.d, y = -1.2;
  k.slab('stone', w + 0.35, 1.75, d + 0.35, 0, y, 0, { c: 0xb9b4ac }); y = 0.55;
  k.slab(chalet || (timber && r.chance(0.5)) ? 'stone' : 'plaster', w, gh, d, 0, y, 0, { c: chalet ? 0xcac4ba : wall });
  const face = (f: number) => (f % 2 ? d : w), dep = (f: number) => (f % 2 ? w : d) / 2;
  // --- ground floor front
  const doorX = o.shop ? -w * 0.32 : r.range(-0.12, 0.12) * w;
  k.push(doorX, 0.45, d / 2);
  k.slab('stone', 1.9, 0.2, 1.2, 0, -0.1, 0.6, { c: 0xa9a49c }).slab('stone', 2.4, 0.18, 1.7, 0, -0.28, 0.75, { c: 0x9a958d });
  k.slab('wood', 1.05, 2.15, 0.1, 0, 0.1, 0.03, { c: shut }); k.slab('timber', 0.14, 2.3, 0.2, -0.62, 0.1, 0.06, { c: beam }).slab('timber', 0.14, 2.3, 0.2, 0.62, 0.1, 0.06, { c: beam }).slab('timber', 1.5, 0.18, 0.24, 0, 2.36, 0.06, { c: beam });
  if (!lod) { k.wreath(0.3, 0, 1.55, 0.14, 0, 8); k.ball('gold', 0.05, 0.38, 1.1, 0.12, { c: 0xd9a441 }, 8); }
  // little gabled hood
  for (const s of [-1, 1]) k.box('wood', 1.25, 0.07, 1.0, s * 0.46, 2.86, 0.5, { rz: -s * 0.62, c: 0x6a4428 }); k.snowGable(1.05, 0.72, 1.08, 0.13, 0, 2.52, 0.5);
  k.lantern(0.98, 1.6, 0.34, 0.6, 1.25, 11); k.pop();
  if (o.shop) {
    const sw = w * 0.52, sx = w * 0.17;
    k.win(sw, 1.9, sx, 1.95, d / 2, 0, { frame: shut, light: 2.6, cell: r.pick([1, 5, 9, 13]) }); k.box('timber', 0.08, 1.9, 0.1, sx, 1.95, d / 2 + 0.06, { c: shut });
    awning(k, sw + 0.8, 1.5, sx, 3.45, d / 2 + 0.02, r.pick([[0xa31621, 0xf2eadb], [0x1f5a3a, 0xf2eadb], [0x27405f, 0xe9dfca]]));
    k.sign(o.shop[0], o.shop[1], 3.1, 0.78, sx, 3.98, d / 2 + 0.2); k.string([sx - sw / 2 - 0.5, 3.3, d / 2 + 1.52], [sx + sw / 2 + 0.5, 3.3, d / 2 + 1.52], 0.16, 0.3, 'mix', 0.6, false);
    for (let i = 0; i < 5; i++) { const t = r.pick([0xb81824, 0xd8a440, 0x2d6b44, 0xe9dcc4]); k.slab('paint', 0.3, r.range(0.2, 0.42), 0.26, sx - sw * 0.4 + (i / 4) * sw * 0.8, 1.0, d / 2 + 0.22, { c: t }); }
  } else { const n = w > 7 ? 2 : 1; for (const s of n > 1 ? [-1, 1] : [doorX > 0 ? -1 : 1]) k.win(1.05, 1.35, s * w * 0.32, 2.05, d / 2, 0, { shutter: shut, box: !lod && r.chance(0.6), light: 1.5 }); }
  for (const f of [1, 3, 2]) { const n = Math.max(1, Math.floor(face(f) / 3.4)); for (let i = 0; i < n; i++) if (r.chance(f === 2 ? 0.7 : 0.9)) { const t = ((i + 0.5) / n - 0.5) * face(f), a = (f * Math.PI) / 2; k.win(0.95, 1.25, Math.sin(a) * dep(f) + Math.cos(a) * t, 2.05, Math.cos(a) * dep(f) - Math.sin(a) * t, a, { light: 0.9, shutter: lod ? undefined : shut }); } }
  y += gh;
  // --- upper floors
  for (let q = 1; q < o.floors; q++) {
    w += jet * 2; d += jet * 2;
    k.slab(chalet ? 'wood' : 'plaster', w, fh, d, 0, y, 0, { c: chalet ? r.pick([0xa8744a, 0x8f5f3c, 0xb98a5c]) : wall });
    if (jet > 0.1) for (let i = 0; i <= 6; i++) k.box('timber', 0.18, 0.2, 0.36, (i / 6 - 0.5) * (w - 0.2), y - 0.09, d / 2 - 0.06, { c: beam });
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2, L = face(f); k.push(Math.sin(a) * dep(f), y, Math.cos(a) * dep(f), a);
      const n = Math.max(1, Math.floor(L / (f ? 3.2 : 2.7))), ww = 1.0, wh = 1.35;
      if (timber) {
        k.box('timber', L + 0.12, 0.24, 0.16, 0, 0.12, 0.03, { c: beam }).box('timber', L + 0.12, 0.2, 0.16, 0, fh - 0.1, 0.03, { c: beam }).box('timber', L, 0.13, 0.12, 0, 0.92, 0.03, { c: beam });
        const m = n * 2 + 1; for (let i = 0; i <= m; i++) k.box('timber', 0.17, fh, 0.14, (i / m - 0.5) * (L - 0.1), fh / 2, 0.03, { c: beam });
        for (let i = 0; i < m; i++) if (i % 2 === 0) { const x0 = (i / m - 0.5) * L, x1 = ((i + 1) / m - 0.5) * L, up = (i / 2) % 2 === 0; k.beam('timber', [up ? x0 : x1, 0.2, 0.03], [up ? x1 : x0, fh - 0.2, 0.03], 0.14, 0.11, { c: beam }); }
      } else if (o.style === 'town') { k.box('stone', L + 0.16, 0.2, 0.18, 0, 0.05, 0.03, { c: 0xd8cfc0 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box('stone', i % 2 ? 0.34 : 0.5, fh / 6 - 0.03, 0.09, s * (L / 2 - (i % 2 ? 0.17 : 0.25)), (i + 0.5) * fh / 6, 0.03, { c: 0xd2c9ba }); }
      for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (timber ? L * (1 - 1 / (n * 2 + 1)) + 0 : L); if (r.chance(0.94)) k.win(ww, wh, x, 1.62, 0, 0, { shutter: timber || lod ? undefined : shut, box: !lod && !f && r.chance(0.55), frame: timber ? beam : 0x5a4030, light: q === 1 ? (f ? 0.5 : 1.0) : 0 }); }
      if (chalet && f === 0) balcony(k, L * 0.92, lod);
      k.pop();
    }
    y += fh;
  }
  // --- roof: gable towards the street
  const pitch = chalet ? 0.58 : r.range(0.98, 1.2), ov = chalet ? 1.35 : 0.55, half = w / 2 + ov * 0.8, rise = half * pitch, len = d + ov * 2, wallRise = (w / 2) * pitch;
  k.plate(chalet ? 'wood' : 'plaster', [[-w / 2, 0], [w / 2, 0], [0, wallRise]], d - 0.02, 0, y - 0.02, 0, { c: chalet ? 0x9a6a44 : wall });
  const drop = -ov * 0.8 * pitch;
  for (const s of [-1, 1]) {
    const L = Math.hypot(half, rise), a = Math.atan2(rise, half);
    k.box('roof', L, 0.16, len, (s * half) / 2, y + drop + rise / 2 + 0.05, 0, { rz: -s * a, c: r.pick([0xb5684e, 0x8a5548, 0x7a6a66]) });
    for (const z of [-1, 1]) k.box('timber', L + 0.05, 0.24, 0.1, (s * half) / 2, y + drop + rise / 2 - 0.02, z * (len / 2), { rz: -s * a, c: beam });
    if (!lod) k.icicles(-len / 2 + 0.2, len / 2 - 0.2, y + drop - 0.04, s * (half - 0.05), 'z', Math.round(len * 1.5));
  }
  k.snowGable(half + 0.08, rise + 0.05, len + 0.16, chalet ? 0.52 : 0.38, 0, y + drop + 0.14, 0);
  if (timber) { for (let i = -2; i <= 2; i++) { const x = (i * w) / 6.4, hh = wallRise * (1 - Math.abs(x) / (w / 2)) - 0.1; if (hh > 0.3) k.box('timber', 0.15, hh, 0.12, x, y + hh / 2, d / 2 + 0.02, { c: beam }); } k.box('timber', w * 0.52, 0.16, 0.13, 0, y + wallRise * 0.47, d / 2 + 0.02, { c: beam }); k.box('timber', w, 0.2, 0.14, 0, y + 0.06, d / 2 + 0.02, { c: beam }); }
  if (wallRise > 2) k.win(0.85, 1.05, 0, y + wallRise * 0.28 + 0.1, d / 2 + 0.03, 0, { frame: beam });
  if (wallRise > 2.4) k.win(0.8, 0.95, 0, y + wallRise * 0.28, -d / 2 - 0.02, Math.PI, { frame: beam });
  // string lights follow the gable
  if (r.chance(lod ? 0.55 : 0.86)) { const t = r.pick([0, 0, 0, 'mix'] as const), z = len / 2 + 0.1; for (const s of [-1, 1]) k.string([s * half, y + drop - 0.12, z], [0, y + drop + rise - 0.12, z], 0.06, 0.42, t, 0.75, false); k.light(0, y + 0.5, d / 2 + 0.8, 0xffa24c, 0.8, 10); }
  // dormers
  if (!chalet && d > 7 && !lod) for (const s of [-1, 1]) if (r.chance(0.65)) { const z = r.range(-0.2, 0.2) * d, hx = half * 0.55, hy = y + drop + rise * 0.45; k.push(s * hx, hy, z, (s * Math.PI) / 2); k.slab('plaster', 1.35, 1.3, 1.6, 0, 0, -0.55, { c: wall }); k.win(0.8, 0.85, 0, 0.75, 0.26, 0, { frame: beam }); k.plate('plaster', [[-0.68, 0], [0.68, 0], [0, 0.72]], 1.6, 0, 1.3, -0.55, { c: wall }); for (const e of [-1, 1]) k.box('roof', 1.18, 0.08, 2.1, e * 0.42, 1.66, -0.6, { rz: -e * 0.8 }); k.snowGable(0.92, 0.95, 2.1, 0.2, 0, 1.14, -0.6); k.pop(); }
  // chimney
  { const s = r.sign(), z = r.range(-0.28, 0.28) * d, x = s * half * 0.42, top = y + drop + rise + r.range(0.5, 1.1), b = y + drop + rise * 0.35; k.slab('stone', 0.85, top - b, 0.85, x, b, z, { c: 0xb08a78 }).slab('stone', 1.05, 0.2, 1.05, x, top - 0.05, z, { c: 0x9a8a80 }); k.snowTop(1.05, 1.05, 0.26, x, top + 0.13, z); if (r.chance(0.72)) k.smoke(x, top + 0.35, z, 0.75, 1.25); }
  const W = k.world(0, 0, 0); addCollider(W.x, W.z, Math.max(o.w, o.d) * 0.62, y + rise); k.lf.shadeRect(W.x, W.z, o.w, o.d, k.yaw(), 0.85);
  k.rng = old;
}
function balcony(k: Kit, L: number, lod: number) {
  const c = 0x7a4c2a; k.box('wood', L, 0.12, 1.15, 0, 0.0, 0.58, { c }).box('wood', L, 0.1, 0.12, 0, 0.98, 1.12, { c }).box('wood', L, 0.07, 0.07, 0, 0.18, 1.12, { c }); k.snowTop(L, 0.2, 0.1, 0, 1.03, 1.12); k.snowTop(L * 0.94, 0.5, 0.1, 0, 0.06, 0.8);
  const n = Math.round(L / (lod ? 0.5 : 0.24)); for (let i = 0; i <= n; i++) k.box('wood', i % 6 === 0 ? 0.1 : 0.09, 0.85, 0.035, (i / n - 0.5) * (L - 0.1), 0.56, 1.12, { c: i % 2 ? 0x8a5832 : 0x74482a });
  for (let i = 0; i < L / 0.55; i++) k.ball('green', 0.13, (i / (L / 0.55) - 0.48) * L, 0.92 - 0.08 * Math.sin(i * 1.3), 1.2, { c: 0x24442c }, 6); k.string([-L / 2, 0.98, 1.26], [L / 2, 0.98, 1.26], 0.12, 0.28, 0, 0.6, false);
  for (const s of [-1, 1]) k.beam('wood', [s * L * 0.44, -0.75, 0], [s * L * 0.44, -0.05, 0.95], 0.12, 0.12, { c });
}
export function awning(k: Kit, w: number, d: number, x: number, y: number, z: number, cols: number[]) {
  const n = Math.max(6, Math.round(w / 0.42)); for (let i = 0; i < n; i++) { const q = x + ((i + 0.5) / n - 0.5) * w; k.box('cloth', w / n, 0.035, d * 1.08, q, y - 0.28, z + d / 2, { rx: 0.4, c: cols[i % 2] }); k.box('cloth', w / n, 0.24, 0.03, q, y - 0.64, z + d - 0.02, { c: cols[i % 2] }); }
  k.push(x, y - 0.24, z + d / 2); k.pushM(new THREE.Matrix4().makeRotationX(0.4)); k.snowTop(w, d, 0.15, 0, 0, 0); k.pop(); k.pop();
}

const SHOPS: [string, string][] = [['圣诞面包房', 'Bakery · Bäckerei'], ['木偶玩具店', 'The Toy Workshop'], ['雪夜书店', 'Winter Books'], ['姜饼小屋', 'Gingerbread House'], ['热可可馆', 'Hot Chocolate'], ['星光礼品店', 'Starlight Gifts'], ['钟表匠', 'Clockmaker'], ['花与槲寄生', 'Mistletoe Florist']];

/** Lay out the whole town. Returns the number of buildings. */
export function buildVillage(k: Kit, density = 1) {
  const r = new Rng(88), placed: { x: number; z: number; r: number }[] = [{ x: 34, z: -91, r: 24 }, { x: -43, z: -70, r: 9 }]; let count = 0, shop = 0;
  const track = TRACK.getSpacedPoints(260);
  const free = (x: number, z: number, R: number, road = 1) => {
    if (Math.hypot(x, z) < 47 + R * 0.8) return false; if (waterSdf(x, z) < R + 1.5) return false; if (roadDist(x, z) < R * road) return false;
    for (const p of placed) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + R) ** 2) return false;
    for (const p of track) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (R + 4.5) ** 2) return false; return true;
  };
  const put = (x: number, z: number, ry: number, o: Partial<H>) => {
    const w = o.w ?? r.range(6.4, 9.4), d = o.d ?? r.range(7, 10.5), R = Math.hypot(w, d) * 0.47; if (!free(x, z, R, 0.86)) return false;
    placed.push({ x, z, r: R }); count++; const dist = Math.hypot(x, z);
    k.push(x, groundHeight(x, z) + 0.02, z, ry); house(k, { w, d, floors: o.floors ?? r.int(2, 3), style: o.style ?? r.pick(['timber', 'timber', 'town', 'chalet'] as const), shop: o.shop, lod: o.lod ?? (dist > 105 ? 1 : 0), seed: r.int(1, 1e9) }); k.pop(); return true;
  };
  // 1. the square: a tight ring of tall gabled fronts, open to the lake in the south
  for (let a = 1.1; a < TAU - 1.06; a += 0.183) { const R = 55.5 + r.range(-0.6, 1.2), x = Math.sin(a) * R, z = Math.cos(a) * R; put(x, z, a + Math.PI + r.range(-0.05, 0.05), { w: r.range(7, 9), d: r.range(8, 10), floors: r.int(2, 4), style: r.pick(['timber', 'timber', 'town'] as const), shop: shop < 40 && r.chance(0.72) ? SHOPS[shop++ % SHOPS.length] : undefined, lod: 0 }); }
  // 2. houses along every street
  for (const rd of ROADS.slice(0, 8)) {
    const c = new THREE.CatmullRomCurve3(rd.p.map((p) => new THREE.Vector3(p[0], 0, p[1]))), L = c.getLength(), main = rd === ROADS[0];
    for (let s = 6; s < L; s += main ? 9.2 : 10.5) for (const sd of [-1, 1]) { const p = c.getPointAt(s / L), t = c.getTangentAt(s / L), nx = t.z * sd, nz = -t.x * sd, off = rd.w / 2 + 6.2 + r.range(0, main ? 0.4 : 1.6); put(p.x + nx * off, p.z + nz * off, Math.atan2(-nx, -nz) + r.range(-0.06, 0.06), main ? { w: r.range(7, 8.6), floors: r.int(2, 3), style: r.pick(['timber', 'timber', 'town', 'chalet'] as const), shop: r.chance(0.6) ? SHOPS[shop++ % SHOPS.length] : undefined } : {}); }
  }
  // 3. looser outskirts
  for (let i = 0; i < 420 * density && count < 118 * density + 20; i++) { const a = r.next() * TAU, R = r.range(76, 168), x = Math.sin(a) * R, z = Math.cos(a) * R; if (roadDist(x, z) < 7) continue; put(x, z, a + Math.PI + r.range(-0.7, 0.7), { style: r.pick(['chalet', 'timber', 'town'] as const), floors: 2 }); }
  // 4. lonely cabins with one warm light, up in the hills
  for (let i = 0; i < 44; i++) { const a = r.range(-2.3, 2.3), R = r.range(235, 430), x = Math.sin(a) * R, z = -Math.cos(a) * R; const w = r.range(6, 8); k.push(x, groundHeight(x, z) + 0.5, z, r.next() * TAU); house(k, { w, d: r.range(7, 9), floors: 2, style: 'chalet', lod: 1, seed: r.int(1, 1e9) }); k.pop(); placed.push({ x, z, r: 9 }); }
  return { count, placed };
}
