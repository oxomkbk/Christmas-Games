import * as THREE from 'three';
import { clamp, fbm, lerp, noise2, ridged, smooth } from '../core/rng';

/** The master plan: where water, roads and the railway are, and how high the ground is. */
export const ICE_Y = -0.35;
export const SQUARE_R = 44;

export const RIVER: [number, number][] = [[62, 118], [98, 92], [112, 58], [106, 12], [118, -40], [150, -92], [196, -150], [262, -214]];
export const ROADS: { p: [number, number][]; w: number }[] = [
  { p: [[-40, 2], [-70, 0], [-105, -6], [-142, 4], [-176, 0]], w: 8.5 },     // main Christmas street
  { p: [[40, 0], [70, 4], [96, 9], [122, 14], [150, 8], [178, 20]], w: 7 },   // over the stone bridge
  { p: [[14, -42], [24, -62], [30, -76]], w: 13 },                            // to the cathedral
  { p: [[-26, -34], [-44, -58], [-60, -92], [-52, -132]], w: 6 },             // past the clock tower
  { p: [[-70, 0], [-78, 34], [-104, 58], [-138, 66]], w: 5 },
  { p: [[-105, -6], [-100, -42], [-84, -76], [-60, -92]], w: 5 },
  { p: [[72, -46], [58, -70], [62, -108], [40, -128]], w: 5 },
  { p: [[40, 0], [62, -24], [72, -46]], w: 5 },
  { p: [[122, 14], [140, 44], [150, 66], [158, 84]], w: 2.6 },                // glowing path to the wishing garden
];
export const GARDEN = new THREE.Vector3(164, 0, 92);
export const CASTLE = new THREE.Vector2(-262, -430);

function segDist(px: number, pz: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
export function polyDist(p: [number, number][], x: number, z: number) {
  let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, segDist(x, z, p[i - 1], p[i])); return d;
}
/** Signed distance (approx, m) to the water's edge: negative on the ice. */
export function waterSdf(x: number, z: number) {
  const w = noise2(x * 0.028 + 3, z * 0.028) * 7 + noise2(x * 0.09, z * 0.09) * 1.6;
  const ex = x / 104, ez = (z - 130) / 78, l = Math.hypot(ex, ez);
  const wob = Math.min(1, Math.max(0, Math.abs(x) - 26) / 30);          // straight quay in front of the square
  const lake = (l - 1) * 78 + w * (0.15 + 0.85 * wob);
  const river = polyDist(RIVER, x, z) - 7 - w * 0.35;
  return Math.min(lake, river);
}
export const roadDist = (x: number, z: number) => { let d = 1e9; for (const r of ROADS) d = Math.min(d, polyDist(r.p, x, z) - r.w / 2); return d; };

/* ---------- railway ---------- */
const T: [number, number, number][] = [
  [0, 9.5, 186], [66, 9.5, 180], [126, 8, 156], [172, 4.5, 118], [196, 2.4, 62], [198, 2.2, 6], [184, 5, -52], [160, 8.5, -100], [112, 10, -146],
  [48, 11, -166], [-18, 11, -164], [-84, 9, -152], [-146, 5, -118], [-186, 2.4, -66], [-204, 1.8, -8], [-194, 2.2, 52], [-164, 4.5, 110], [-122, 8, 152], [-64, 9.5, 180],
];
export const TRACK = new THREE.CatmullRomCurve3(T.map((p) => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal');
TRACK.arcLengthDivisions = 1200;
export const TRACK_LEN = TRACK.getLength();
const TS = TRACK.getSpacedPoints(520);
function nearTrack(x: number, z: number): [number, number] {
  const r = Math.hypot(x, z); if (r < 110 || r > 250) return [1e3, 0];
  let d = 1e9, y = 0; for (const p of TS) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; } }
  return [Math.sqrt(d), y];
}

function baseHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  let h = 0.35 * fbm(x * 0.03, z * 0.03, 3) * smooth(46, 80, r);
  const hills = smooth(150, 460, r);
  if (hills > 0) h += hills * (22 + 30 * fbm(x * 0.0052 + 5, z * 0.0052, 5) + r * 0.03);
  const m = smooth(480, 1500, r);
  if (m > 0) {
    const wx = fbm(x * 0.0011, z * 0.0011, 3) * 260, wz = fbm(x * 0.0011 + 9, z * 0.0011, 3) * 260;
    const a = Math.atan2(x, -z);                                          // 0 = north, + = east
    const gap = 1 - 0.42 * Math.exp(-(((a - 0.235) / 0.2) ** 2));           // a saddle under the moon
    h += m * gap * (Math.pow(ridged((x + wx) * 0.00135, (z + wz) * 0.00135, 7), 1.25) * 520 + 40) * (0.75 + 0.35 * noise2(a * 2.2 + 4, 1.5));
  }
  const cd = Math.hypot(x - CASTLE.x, z - CASTLE.y);
  const crag = Math.exp(-((cd / 92) ** 2));
  h += crag * (92 + 26 * ridged(x * 0.012, z * 0.012, 4));
  if (cd < 40) h = lerp(h, 152, smooth(40, 24, cd));
  return h;
}
export function groundHeight(x: number, z: number): number {
  let h = baseHeight(x, z);
  const r = Math.hypot(x, z);
  if (r < 420) {
    const s = waterSdf(x, z), k = smooth(3.6, -2.2, s);
    h = lerp(h, -1.7, k);
    if (s > 0 && s < 14) h += 0.55 * Math.sin((s / 14) * Math.PI) * smooth(30, 60, Math.abs(x) + Math.max(0, z - 60));
  }
  const [d, y] = nearTrack(x, z);
  if (d < 16) { const base = y - 0.75; if (base - h < 4.2) h = lerp(h, base, smooth(12, 3.2, d)); else if (d < 8 && h > base - 6) h = lerp(h, Math.min(h, base - 6), smooth(8, 4, d)); }
  return h;
}
/** Where the railway needs a viaduct instead of an embankment. */
export function needsViaduct(p: THREE.Vector3) { return p.y - 0.75 - Math.min(baseHeight(p.x, p.z), waterSdf(p.x, p.z) < 1 ? -1.7 : 99) >= 4.2; }

/** Things the visitor should not walk through: x, z, radius, height. */
export const colliders: { x: number; z: number; r: number; h: number }[] = [];
export const addCollider = (x: number, z: number, r: number, h: number) => colliders.push({ x, z, r, h });
