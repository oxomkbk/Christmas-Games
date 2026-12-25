import gsap from 'gsap';
import * as THREE from 'three';
import type { App } from '../App';
import { KeyPath, view } from './Director';
import { litState } from './Ceremony';
import { TREE, treeRadius } from '../world/Tree';

/** Twenty seconds: chase a stag of light through a sleeping town, and watch it wake everything up. */
export const chase = new KeyPath([
  [0, [250, 150, 400], [10, 40, -120], 52], [2.4, [150, 52, 292], [52, 10, 150], 56], [4.2, [66, 17, 236], [2, 11, 168], 58], [6.2, [-68, 19, 186], [-84, 8, 96], 60], [8.2, [-146, 9, 42], [-122, 5.5, -2], 62], [9.6, [-125, 4.3, -1.2], [-84, 5.0, -4], 66], [10.7, [-100, 4.0, -5.7], [-52, 6.0, 0.5], 66], [11.9, [-68, 3.9, 0.2], [-20, 9, 1], 66], [13, [-42, 4.2, 1.7], [-4, 13, 3], 64], [15, [-25, 8, 27], [0, 20, 0], 62], [17.1, [-8, 12, 52], [0, 34, 0], 60], [21, [-8, 6.1, 108], [-7, 12.4, 0], 40],
]);
export function buildOpening(a: App): gsap.core.Timeline {
  const m = a.mix, S = a.sound, M = a.magic.u, tl = gsap.timeline({ paused: true }), v = view(); Object.assign(m, { pow: 0, lit: 0, low: 0.04, win: 0.03, vill: 0.26, star: 0.03, snow: 0.9, aur: 1.15, expo: 1, rays: 0, dust: 0 }); M.uSp.value = M.uSpA.value = 0;
  a.spec.beams.value = 0; const D = 17.2; a.spec.stag.run((k, o) => { const T = k * D; if (T < 12.6) { chase.at(T + 0.95, v); o.copy(v.p); const d = v.l.clone().sub(v.p).normalize(); o.addScaledVector(d, 10); o.y = Math.max(o.y - 3.2, 1.2); } else { const q = (T - 12.6) / (D - 12.6), y = 3 + (TREE.starY - 3) * q * q * (3 - 2 * q), an = -1.35 + q * 13.5, R = (treeRadius(Math.max(y, 3.2)) + 7) * (1 - 0.8 * Math.max(0, q - 0.8) / 0.2); const s = new THREE.Vector3(Math.sin(an) * R, y, Math.cos(an) * R); if (q < 0.08) { chase.at(T + 0.95, v); const d = v.l.clone().sub(v.p).normalize(); const w = v.p.clone().addScaledVector(d, 10); w.y = Math.max(w.y - 3.2, 1.2); s.lerp(w, 1 - q / 0.08); } o.copy(s); } }, D, 2.3);
  tl.call(() => { S.duckMusic(1); S.setIntensity(2.1); S.cue(8); S.whoosh(0.12); }, [], 0.02);
  for (let i = 0; i < 9; i++) tl.call(() => { const p = a.spec.stag.pos; a.spec.wave(p.x, p.z, i % 2 ? '#ffb050' : '#8cc8ff', 2.3, 30); S.whoosh(0.07); S.note(i); }, [], 2.6 + i * 1.18);
  tl.to(m, { win: 0.7, vill: 0.95, duration: 5.2, ease: 'sine.in' }, 7.6).call(() => S.riser(4.4), [], 12.7).set(m, { pow: 1.15 }, 12.4).to(m, { lit: 1, low: 0, duration: 4.5, ease: 'sine.inOut' }, 12.6).to(M.uSpA, { value: 1, duration: 0.8 }, 12.4).to(M.uSp, { value: 1, duration: 5.2, ease: 'none' }, 12.4)
    .call(() => { ignite(a, 1); S.setIntensity(3); S.cue(16); }, [], D).to(m, { star: 5.6, rays: 1.5, expo: 1.12, duration: 0.35, ease: 'power3.out' }, D).to(m, { ...litState(), aur: 2, duration: 5, ease: 'sine.out' }, D + 0.7).to(M.uSpA, { value: 0, duration: 1.6 }, D + 0.3).to(a.spec.beams, { value: 1.25, duration: 1.4 }, D).to(m, { win: 1, vill: 1.1, duration: 0.5 }, D)
    .call(() => a.spec.stag.gallop(new THREE.Vector3(-8, 6, 108)), [], D + 3).call(() => a.openingDone(), [], 21).to(a.spec.beams, { value: 0.4, duration: 7 }, 30);
  return tl;
}
/** Star bursts, three rings of light cross the town, and the sky answers. */
export function ignite(a: App, scale = 1) {
  const s = new THREE.Vector3(0, TREE.starY, 0), nx = Math.min(1, Math.max(0.4, a.cam.aspect / 1.6)), V = (x: number, y: number, z: number) => new THREE.Vector3(x * nx, y, z); a.magic.u.uB.value = 0; a.flashStar(); a.sound.impact(1); a.punch(12); a.spec.halo(s, '#fff0cc', 170); a.fw.after(0.12, () => a.spec.halo(s, '#ff9a70', 120)); a.spec.wave(0, 0, '#ffb450', 3.6 * scale, 58); a.fw.after(0.35, () => a.spec.wave(0, 0, '#ff4a80', 2.9 * scale, 60)); a.fw.after(0.75, () => a.spec.wave(0, 0, '#4aa8ff', 3.0 * scale, 62)); a.spec.touchTree(1, 0);
  const T = ['gold', 'rose', 'ice', 'violet', 'green', 'red', 'champagne'] as const; for (let i = 0; i < 9; i++) { const e = i - 4; a.fw.after(0.25 + Math.abs(e) * 0.13, () => a.fw.burst(i % 2 ? 'peony' : 'chrysanthemum', V(e * 31, 78 + 20 * Math.cos(e * 0.42), -95), 0.9, T[i % 7], 'white')); }
  a.fw.after(1.5, () => a.fw.burst('heart', V(-62, 100, -100), 1.25, 'rose')); a.fw.after(1.7, () => a.fw.burst('heart', V(62, 100, -100), 1.25, 'red')); a.fw.after(2.5, () => a.fw.mega(V(0, 104, -120), 0.8)); for (let i = 0; i < 6; i++) a.fw.after(3.6 + i * 0.42, () => a.fw.launch(i % 2 ? 'multi' : 'willow', V((i % 2 ? 1 : -1) * (40 + i * 13), 88 + (i % 3) * 9, -110), { size: 1.15, tone: T[i % 7], rise: 1.4 }));
}
