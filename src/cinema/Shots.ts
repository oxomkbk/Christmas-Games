import * as THREE from 'three';
import type { World } from '../world/World';
import { TRACK, TRACK_LEN, groundHeight } from '../world/Layout';
import { KeyPath, type Shot, type View } from './Director';
import { TREE, treeRadius } from '../world/Tree';

/** Main view over the ice, breathing very slowly. */
export const HERO = { p: new THREE.Vector3(-8, 5.2, 108), l: new THREE.Vector3(-7, 12.4, 0), fov: 40 };
export const heroIdle = (t: number, o: View) => { const a = Math.sin(t * 0.035) * 0.10, R = 108 + Math.sin(t * 0.05) * 4; o.p.set(HERO.p.x + Math.sin(a) * R * 0.75, HERO.p.y + 0.9 + Math.sin(t * 0.06) * 0.9, Math.cos(a) * R); o.l.set(HERO.l.x + Math.sin(t * 0.045) * 1.5, HERO.l.y, 0); o.fov = HERO.fov; };

/** Fly-in: mountains, clouds, the train on its bridge, rooftops, the street, the arch, the tree. */
export const introPath = new KeyPath([
  [0, [330, 235, 560], [40, 95, -260], 46], [5, [250, 170, 430], [30, 40, -80], 44], [9.5, [160, 66, 300], [70, 12, 150], 42], [13, [84, 26, 246], [28, 11, 172], 42], [16.5, [-14, 21, 222], [-20, 11, 120], 42], [20, [-108, 27, 128], [-78, 8, 30], 44],
  [23.2, [-150, 15, 36], [-118, 5.5, -2], 46], [25.6, [-136, 6.2, 4.5], [-90, 5.0, -1], 48], [28.6, [-98, 3.9, -4.6], [-44, 6.0, 0.6], 48], [31.2, [-66, 3.5, 0.4], [-22, 9, 0.9], 48], [33.6, [-42, 3.5, 1.7], [-3, 16, 3], 52], [37.2, [-29.5, 5.5, 25.5], [0, 20, 0], 54], [41.5, [-24, 5.6, 72], [-3, 17, 0], 44], [46, [-8, 6.1, 108], [-7, 12.4, 0], 40],
]);

export function makeShots(w: World, fx: { fireworks: () => void }): Shot[] {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), S: Shot[] = [], add = (id: string, zh: string, en: string, keys: Parameters<typeof mk>[0], dof?: [number, number]) => { const path = mk(keys); S.push({ id, zh, en, dur: path.dur, path, dof }); }, mk = (k: ConstructorParameters<typeof KeyPath>[0]) => new KeyPath(k);
  add('aerial', '俯瞰小镇', 'Village from above', [[0, [-190, 96, 205], [-20, 6, -10], 38], [8, [-120, 66, 185], [-8, 12, -14], 38], [15, [-34, 40, 172], [0, 16, -10], 37]]);
  add('hero', '圣诞树 · 主视角', 'The great tree', [[0, [-16, 4.2, 122], [-2, 15, 0], 34], [13, [9, 7.5, 90], [0, 18, 0], 38]]);
  add('low', '仰望巨树', 'Beneath the boughs', [[0, [-15, 1.5, 27.5], [-1.5, 17, 1], 58], [12, [8.5, 1.7, 28.5], [0.5, 24, 0], 56]]);
  S.push({ id: 'orbit', zh: '环绕圣诞树', en: 'Slow orbit', dur: 22, live: (_t, k, o) => { const a = -0.55 + k * 2.4, R = 43 - 4 * Math.sin(k * Math.PI); o.p.set(Math.sin(a) * R, 13 + 12 * k, Math.cos(a) * R); o.l.set(0, 19 + 6 * k, 0); o.fov = 50; } });
  S.push({ id: 'ornament', zh: '饰品特写', en: 'Ornaments, close', dur: 13, dof: [3.4, 0.85], live: (_t, k, o) => { const a = 0.42 - 0.30 * k, y = 9.6 + 1.5 * k, R = treeRadius(y) + 4.4 - 0.7 * k; o.p.set(Math.sin(a) * R, y + 0.3, Math.cos(a) * R); const b = a - 0.05, q = treeRadius(y) * 0.92; o.l.set(Math.sin(b) * q, y - 0.1, Math.cos(b) * q); o.fov = 34; } });
  add('macro', '雪之微光', 'Snow, sparkling', [[0, [-11.2, 0.62, 46.4], [-8.4, 0.34, 40.2], 34], [12, [-9.6, 0.52, 45.0], [-7.6, 0.5, 39.6], 30]], [5.2, 0.8]);
  S.push({ id: 'branches', zh: '穿过树梢', en: 'Through the upper boughs', dur: 16, live: (_t, k, o) => { const a = 2.5 - 2.6 * k, y = 21 + 21 * k, R = treeRadius(y) + 3.4 + 7.5 * k * k; o.p.set(Math.sin(a) * R, y, Math.cos(a) * R); const b = a - 0.65 + 0.6 * k; o.l.set(Math.sin(b) * R * (0.72 - 0.7 * k), y + 1.6 + 2.0 * k, Math.cos(b) * R * (0.72 - 0.7 * k)); o.fov = 52; } });
  S.push({ id: 'train', zh: '追随列车', en: 'Riding with the train', dur: 18, onStart: () => w.train.setProgress(0.935), live: (_t, k, o) => { const s = w.train.pos, d = w.train.dir, r = V(d.z, 0, -d.x); const out = V(s.x, 0, s.z).normalize(), sg = Math.sign(r.dot(out)) || 1; o.p.copy(s).addScaledVector(r, sg * (15 - 3 * k)).addScaledVector(d, 13 - 20 * k); o.p.y = s.y + 3.2 + 3.0 * k; o.l.copy(s).addScaledVector(d, -3 - 9 * k); o.l.y += 3.0; o.fov = 46; } });
  add('lake', '冰湖倒影', 'Reflections on the ice', [[0, [-46, 1.25, 96], [-3, 12.5, 0], 38], [15, [16, 1.55, 101], [0, 13.5, 0], 37]]);
  add('street', '漫步圣诞街', 'Down the Christmas street', [[0, [-139, 2.6, 5.2], [-108, 4.4, -5.4], 50], [6, [-109, 2.5, -5.2], [-72, 4.6, 0.2], 50], [12, [-79, 2.5, -0.6], [-44, 6.2, 1.2], 50], [18, [-52, 2.6, 1.5], [-6, 13, 1.5], 52]]);
  add('cathedral', '教堂与钟楼', 'Cathedral and clock tower', [[0, [-17, 15, -31], [-43, 20.5, -70], 42], [8, [1, 20, -33], [2, 19, -90], 46], [17, [15, 18.5, -41], [35, 19.5, -91], 50]]);
  add('panorama', '极光与群山', 'Aurora and mountains', [[0, [56, 48, 150], [-110, 82, -300], 48], [16, [-30, 62, 132], [70, 92, -330], 46]]);
  S.push({ id: 'fireworks', zh: '湖畔看烟火', en: 'Fireworks from the shore', dur: 20, onStart: fx.fireworks, path: mk([[0, [30, 4, 158], [0, 44, -20], 46], [20, [-22, 7, 150], [0, 48, -20], 48]]) });
  add('world', '整个圣诞世界', 'The whole Christmas world', [[0, [262, 150, 285], [0, 0, -20], 42], [18, [40, 190, 372], [-10, 10, -40], 42]]);
  void TRACK; void TRACK_LEN; void groundHeight; void TREE; return S;
}
export const ceremonyPath = new KeyPath([
  [0, [-8, 6, 108], [-7, 12.4, 0], 40], [6.5, [-7.5, 4.0, 56], [-1.5, 13, 0], 46], [11.5, [-1, 6.6, 45], [0, 15.5, 0], 54], [17, [12, 13, 47], [0, 27, 0], 56], [20.2, [13, 15, 62], [0, 38, 0], 54], [25, [6, 13, 128], [0, 42, -20], 50], [31, [-7, 12, 152], [0, 50, -30], 48], [38.5, [7, 12.5, 156], [0, 52, -30], 48], [42.5, [-3, 8.5, 122], [-2, 24, 0], 43], [49, [-8, 5.8, 104], [-5, 17.5, 0], 41],
]);
