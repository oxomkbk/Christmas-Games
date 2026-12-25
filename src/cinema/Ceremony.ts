import gsap from 'gsap';
import * as THREE from 'three';
import type { App } from '../App';
import type { Shell, Tone } from '../fx/Fireworks';
import type { Formation } from '../fx/Drones';
import { ignite } from './Opening';

/** Mix controls laid over the current mood. 1 = as the mood intends. */
export const restState = () => ({ pow: 0.86, lit: 1, low: 0, win: 1, vill: 1, star: 0.7, snow: 1, aur: 1, expo: 1, rays: 0.10, dust: 1 });
export const litState = () => ({ pow: 1.12, lit: 1, low: 0, win: 1, vill: 1.06, star: 1.9, snow: 0.9, aur: 1.25, expo: 1, rays: 0.42, dust: 1.5 });
export type Mix = ReturnType<typeof restState>;

type Cue = [t: number, type: Shell, x: number, y: number, z: number, size: number, tone?: Tone, tone2?: Tone];
export const SHOW: Cue[] = [
  [0, 'willow', 0, 104, -110, 1.35], [0.9, 'chrysanthemum', -74, 88, -110, 1.05, 'champagne', 'gold'], [1.1, 'chrysanthemum', 74, 88, -110, 1.05, 'champagne', 'gold'], [2.0, 'palm', -112, 58, -80, 0.8, 'gold'], [2.0, 'palm', 112, 58, -80, 0.8, 'gold'],
  [3.0, 'peony', -98, 84, -120, 1.05, 'red', 'champagne'], [3.3, 'peony', 98, 86, -120, 1.05, 'red', 'champagne'], [4.4, 'multi', -72, 108, -140, 1.1, 'gold', 'rose'], [5.2, 'glitter', 118, 70, -100, 0.85, 'white', 'gold'], [5.8, 'snowflake', 92, 100, -120, 1.05, 'ice'], [6.6, 'cascade', -112, 92, -110, 1.15],
  [7.6, 'chrysanthemum', 104, 74, -120, 0.9, 'gold', 'red'], [8.4, 'heart', -98, 94, -110, 1.1, 'red'], [9.2, 'ring', 120, 92, -120, 0.95, 'champagne', 'red'], [10.0, 'star', 100, 96, -120, 1.05, 'gold'], [10.6, 'palm', -122, 66, -80, 0.85, 'champagne'], [11.6, 'multi', -108, 98, -130, 1.05, 'champagne', 'red'], [12.4, 'cascade', 114, 98, -110, 1.1],
  [13.4, 'peony', -124, 78, -110, 0.95, 'rose', 'champagne'], [14.0, 'heart', 106, 92, -110, 1.1, 'rose'], [15.0, 'glitter', -110, 96, -120, 1.1, 'white', 'gold'], [15.6, 'chrysanthemum', 122, 80, -120, 1, 'red', 'gold'],
  [16.8, 'willow', -92, 106, -120, 1.3], [17.0, 'willow', 92, 106, -120, 1.3], [17.6, 'peony', -52, 72, -90, 0.8, 'champagne', 'white'], [17.6, 'peony', 52, 72, -90, 0.8, 'champagne', 'white'], [18.2, 'chrysanthemum', -124, 84, -120, 1, 'red', 'gold'], [18.4, 'chrysanthemum', 124, 84, -120, 1, 'red', 'gold'], [19.0, 'multi', 0, 120, -150, 1.2, 'gold', 'champagne'], [19.6, 'willow', -46, 112, -120, 1.35], [19.8, 'willow', 46, 112, -120, 1.35],
];

export function runShow(a: App, cues: Cue[] = SHOW) { const nx = Math.min(1, Math.max(0.36, a.cam.aspect / 1.6)); for (const [t, type, x, y, z, s, c1, c2] of cues) a.fw.after(t + 0.01, () => a.fw.launch(type, new THREE.Vector3(x * nx, y, z), { size: s * (0.75 + 0.25 * nx), tone: c1, tone2: c2, rise: 1.7 + (a.sound.toBeat() - 0.3) })); }
export function droneSequence(a: App, hold = 1.5): { f: Formation; hold: number }[] { const named = !!a.cfg.recipient.trim(), text = (f: Formation) => f === 'zh' || f === 'en' || f === 'name', s: Formation[] = a.mode === 'ceremony' ? (named ? ['tree', 'zh', 'en', 'name', 'heart'] : ['tree', 'snowflake', 'zh', 'en', 'heart']) : ['tree', 'snowflake', 'sleigh', 'star', 'zh', 'en', ...(named ? ['name' as const] : []), 'heart']; return s.map((f) => ({ f, hold: hold * (text(f) ? 1.75 : 0.85) })); }

/** The blessing: quiet, awakening, ignition, celebration, words. About fifty seconds. */
export function buildCeremony(a: App): gsap.core.Timeline {
  const m = a.mix, S = a.sound, M = a.magic.u, tl = gsap.timeline({ paused: true });
  // 1. the quiet moment
  tl.call(() => { S.duckMusic(0.42, 1.4); S.setIntensity(0); a.fw.clear(); a.drones.stop(); M.uSp.value = 0; M.uSpA.value = 0; }, [], 0)
    .to(m, { pow: 0, star: 0.05, dust: 0, duration: 4.6, ease: 'sine.inOut' }, 0.3).to(m, { low: 0.10, duration: 3.5, ease: 'sine.inOut' }, 1.6).to(m, { win: 0.10, vill: 0.42, duration: 4.4, ease: 'sine.inOut' }, 0.6).to(m, { snow: 0.35, aur: 0.45, expo: 0.95, rays: 0, duration: 4, ease: 'sine.inOut' }, 0)
    .to(M.uSeed, { value: 1, duration: 2.2, ease: 'sine.out' }, 3.4).call(() => S.sparkle(0.07, 5), [], 3.6).set(m, { lit: 0 }, 5.4).set(m, { pow: 1.05 }, 5.5)
    // 2. the awakening
    .call(() => { S.duckMusic(1, 1.6); S.setIntensity(1.6); S.cue(8); }, [], 6.2).to(M.uSpA, { value: 1, duration: 2.4 }, 6.0).to(M.uSp, { value: 1, duration: 12.0, ease: 'none' }, 6.0).to(M.uSeed, { value: 0, duration: 3 }, 8.2)
    .to(m, { lit: 1, duration: 9.6, ease: 'sine.inOut' }, 7.2).to(m, { win: 1, vill: 1.08, duration: 7.6, ease: 'none' }, 8.0).to(m, { low: 0, duration: 4 }, 9).to(m, { star: 0.8, rays: 0.12, duration: 3.6, ease: 'power2.in' }, 13.8);
  for (let i = 0; i < 7; i++) tl.call(() => S.sparkle(0.05 + i * 0.008, 7), [], 7.6 + i * 1.35);
  // 3. the star
  tl.call(() => S.swell(), [], 15.3).call(() => { M.uB.value = 0; S.setIntensity(3); S.cue(16); [50, 57, 62, 66, 69, 74].forEach((n, i) => S.bell(n, undefined, 0.15 - i * 0.012, 7)); ignite(a, 1); a.spec.beams.value = 1.2; }, [], 17.8)
    .to(m, { star: 5.4, rays: 1.5, expo: 1.12, duration: 0.55, ease: 'power3.out' }, 17.75).to(m, { star: 2.1, rays: 0.5, expo: 1, duration: 5, ease: 'sine.out' }, 18.5).to(m, { aur: 2.3, dust: 1.8, snow: 0.6, duration: 5, ease: 'sine.inOut' }, 17.8).to(M.uSpA, { value: 0, duration: 2.4 }, 18.4)
    // 4. fireworks and drones
    .call(() => runShow(a), [], 21.6).call(() => a.startDrones(droneSequence(a, 1.25), 1.95), [], 21.2).to(m, { aur: 1.2, duration: 6 }, 27)
    // 5. the words
    .call(() => { S.setIntensity(1.3); a.drones.stop(); }, [], 41.2).to(a.spec.beams, { value: 0.4, duration: 5 }, 41).call(() => a.spec.stag.gallop(new THREE.Vector3(0, 8, 120)), [], 31).to(m, { ...litState(), duration: 5, ease: 'sine.inOut' }, 41).call(() => { a.ui.bless(); }, [], 42.6)
    .call(() => { a.fw.launch('willow', new THREE.Vector3(-46, 78, -120), { size: 1.05 }); a.fw.launch('willow', new THREE.Vector3(52, 84, -120), { size: 1.05, rise: 2.3 }); }, [], 46.5).call(() => a.ceremonyDone(), [], 52.5);
  return tl;
}
