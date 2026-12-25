import raw from '../assets/audio/notes.json';
import { Rng } from '../core/rng';

export interface Note { b: number; lane: number; m: number; air: number; rail: number; main: boolean }
export interface Hazard { b: number; lane: number; kind: 0 | 1 | 2 } // 0 snowman, 1 stack of presents, 2 rolling snowball
export interface Pad { b: number; len: number; h: number }
/** Where the board leaves the ground: beat, beats in the air, height. */
export const PADS: Pad[] = [[7, 1.6, 2.6], [15, 2, 4], [23, 2, 3.4], [31, 2, 3.4], [39, 2, 3.4], [55, 2, 3.2], [63, 2, 3.2], [71, 2, 3.4], [94, 2.6, 5], [143, 2, 4], [151, 2, 3.4], [159, 2, 3.4], [167, 2, 3.4], [175, 2.6, 5], [199, 2, 4]].map(([b, len, h]) => ({ b, len, h }));
export const inAir = (b: number) => PADS.find((p) => b > p.b + 0.05 && b < p.b + p.len - 0.05);
/** Steering follows the tune: up the scale is right, down is left, repeated notes weave. */
export function chart(): { notes: Note[]; hazards: Hazard[] } {
  const src = raw as [number, number, number][], r = new Rng(3), notes: Note[] = []; let lane = 0, run = 0, dir = 1;
  src.forEach(([b, m, d], i) => {
    const p = src[i - 1]; if (p) { const dm = m - p[1], gap = b - p[0]; if (gap <= 0.26) { run = 0; } else if (dm === 0) { run++; if (run % 2 === 1 || gap >= 1) { if (Math.abs(lane + dir) > 1) dir = -dir; lane += dir; } } else { run = 0; const s = Math.sign(dm); if (Math.abs(lane + s) <= 1) lane += s; else if (Math.abs(dm) > 4) lane -= s; dir = s; } }
    const pad = inAir(b); notes.push({ b, lane, m, air: pad ? 1 : 0, rail: d >= 1.5 && !pad && b < 207 ? Math.min(d * 0.8, src[i + 1] ? src[i + 1][0] - b - 0.35 : d * 0.7) : 0, main: true });
    // crumbs lead the eye from one note to the next
    const n = src[i + 1]; if (n && n[0] - b === 1 && b >= 176 && b < 208) notes.push({ b: b + 0.5, lane, m: m + 7, air: 0, rail: 0, main: false });
  });
  notes.sort((x, y) => x.b - y.b); const hazards: Hazard[] = [], free = (b: number, l: number, w: number) => notes.every((n) => Math.abs(n.b - b) > w || n.lane !== l) && PADS.every((p) => b < p.b - 1.6 || b > p.b + p.len + 0.8);
  const run2 = (a: number, z: number, step: number, kind: () => 0 | 1 | 2) => { for (let b = a; b < z; b += step) { const p = notes.filter((n) => n.b <= b).pop(), q = notes.find((n) => n.b > b), way = p && q ? [p.lane, q.lane] : [], L = [-1, 0, 1].filter((l) => free(b, l, 0.9) && (l < Math.min(...way) || l > Math.max(...way))); /* never on the line the tune asks you to ride */ if (!L.length) continue; const near = notes.reduce((q, n) => (Math.abs(n.b - b) < Math.abs(q.b - b) ? n : q)); L.sort((x, y) => Math.abs(x - near.lane) - Math.abs(y - near.lane)); hazards.push({ b, lane: L[0], kind: kind() }); } };
  run2(18.5, 46, 2, () => (r.chance(0.5) ? 0 : 1)); run2(50.5, 62, 2, () => 0); run2(64.5, 70, 1, () => 2); run2(72.5, 74, 1, () => 2); run2(84.5, 92, 4, () => 1); run2(146.5, 174, 2, () => (r.chance(0.5) ? 0 : 1)); return { notes, hazards };
}
