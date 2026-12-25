import * as THREE from 'three';

/** A complete mood: sky, key light, fog, snow, tree and film grade. Values are blended continuously. */
export interface Mood {
  zenith: string; mid: string; fog: string; fogHigh: string; fogWarm: string; fogDen: number; moonCol: string; moonI: number; hemiSky: string; hemiGnd: string; hemiI: number;
  az: number; el: number; key: number; sun: number; sunCol: string; moonAmt: number; stars: number; milky: number; cloud: number; aur: number; aurA: string; aurB: string; aurC: string; aurLight: string;
  treeCol: string; treePow: number; star: number; village: number; snow: number; flake: number; fall: number; wind: number; heart: number; dust: number; dustCol: string; snowTint: string; ice: string; iceGlow: number; sparkle: number; pattern: number;
  exposure: number; gain: string; lift: string; sat: number; bloom: number; vignette: number; contrast: number; fireworks: number;
}
const golden: Mood = {
  zenith: '#03081a', mid: '#0b1d42', fog: '#182a4c', fogHigh: '#0b1730', fogWarm: '#4a2c12', fogDen: 0.00095, moonCol: '#9fb8e8', moonI: 1.75, hemiSky: '#6388d0', hemiGnd: '#56658c', hemiI: 0.62,
  az: 0.215, el: 0.285, key: 0.85, sun: 0, sunCol: '#ffa050', moonAmt: 1, stars: 1, milky: 1, cloud: 0.42, aur: 1.7, aurA: '#35f0a0', aurB: '#2fb8ff', aurC: '#9a62ff', aurLight: '#03100c',
  treeCol: '#ffb45c', treePow: 0.95, star: 0.6, village: 1, snow: 0.45, flake: 1, fall: 1, wind: 0.42, heart: 0, dust: 0.5, dustCol: '#ffc468', snowTint: '#ffffff', ice: '#0a2136', iceGlow: 0, sparkle: 1, pattern: 0,
  exposure: 1.05, gain: '#ffffff', lift: '#000000', sat: 1.14, bloom: 0.19, vignette: 0.32, contrast: 1.07, fireworks: 0,
};
export const MOODS: Record<string, { zh: string; en: string; sub: string; subEn: string; m: Mood }> = {
  golden: { zh: '金色圣诞', en: 'Golden Christmas', sub: '温暖灯火 · 静静落雪', subEn: 'Warm lights, gentle snow', m: golden },
  aurora: { zh: '极光秘境', en: 'Aurora Wonderland', sub: '翠色天幕 · 冰晶微光', subEn: 'Emerald skies, glowing ice', m: { ...golden, zenith: '#020a18', mid: '#062a40', fog: '#0c3148', fogHigh: '#061c30', fogWarm: '#36260f', moonCol: '#8fd0e6', moonI: 1.55, hemiSky: '#4fbccc', hemiGnd: '#3c6c8c', hemiI: 0.68, aur: 3.6, cloud: 0.18, stars: 1.25, milky: 0.7, moonAmt: 0.8, aurLight: '#073a2e', treeCol: '#ffc276', snowTint: '#e4fff8', ice: '#0a4650', iceGlow: 0.9, sparkle: 1.8, dust: 0.75, dustCol: '#8dffd8', snow: 0.25, wind: 0.3, gain: '#fafffd', lift: '#000304', sat: 1.08, exposure: 1.08 } },
  romance: { zh: '浪漫初雪', en: 'Romantic Snowfall', sub: '粉金光晕 · 心形雪花', subEn: 'Rose-gold light, falling hearts', m: { ...golden, zenith: '#130a22', mid: '#46264e', fog: '#6a4058', fogHigh: '#35203e', fogWarm: '#5c2c28', fogDen: 0.0015, moonCol: '#ffc4cc', moonI: 1.35, hemiSky: '#e09ab8', hemiGnd: '#8c6478', hemiI: 0.62, aur: 0.35, aurA: '#ff7eb0', aurB: '#ff9ad0', aurC: '#c07aff', aurLight: '#1a0a10', cloud: 0.72, stars: 0.6, milky: 0.3, treeCol: '#ffb08a', star: 0.65, snow: 0.95, flake: 1.65, fall: 0.62, wind: 0.22, heart: 1, dust: 0.85, dustCol: '#ff9fae', snowTint: '#fff0f2', ice: '#3a1e34', gain: '#fff6f2', lift: '#05020a', sat: 1.0, bloom: 0.22, vignette: 0.26, contrast: 0.99, exposure: 1.02 } },
  midnight: { zh: '午夜圣诞', en: 'Midnight Christmas', sub: '银月如霜 · 繁星低垂', subEn: 'Silver moon, brilliant stars', m: { ...golden, zenith: '#01030e', mid: '#061636', fog: '#0f2348', fogHigh: '#050e24', fogWarm: '#141a2c', moonCol: '#c0d6ff', moonI: 2.7, hemiSky: '#4870c8', hemiGnd: '#3a4c7c', hemiI: 0.5, stars: 1.8, milky: 2.0, cloud: 0.1, aur: 0.35, aurA: '#4aa0ff', aurB: '#5a78ff', aurC: '#8a6aff', aurLight: '#02060e', treeCol: '#dbe4ff', treePow: 0.74, star: 0.7, village: 0.55, snow: 0.2, wind: 0.2, dustCol: '#cfe0ff', dust: 0.6, ice: '#08182e', iceGlow: 0.25, sparkle: 2, pattern: 1, gain: '#f4f8ff', sat: 0.94, contrast: 1.08, vignette: 0.42, exposure: 1.04 } },
  sunrise: { zh: '冬日日出', en: 'Winter Sunrise', sub: '晨曦初染 · 雪原生辉', subEn: 'First light over the snow', m: { ...golden, zenith: '#2a5aa8', mid: '#8ea6d2', fog: '#f2b48c', fogHigh: '#a8acd0', fogWarm: '#4a3018', fogDen: 0.00082, moonCol: '#ffc08a', moonI: 4.6, hemiSky: '#8cb4f4', hemiGnd: '#b4a4b8', hemiI: 1.75, az: 0.26, el: 0.15, key: 0.55, sun: 0.70, sunCol: '#ffa452', moonAmt: 0, stars: 0.05, milky: 0, cloud: 0.55, aur: 0, aurLight: '#000000', treePow: 0.6, village: 0.55, snow: 0.18, wind: 0.3, dust: 0.45, dustCol: '#ffd9a0', snowTint: '#fff6ee', ice: '#4a5a78', sparkle: 2.4, gain: '#fffaf4', sat: 1.08, bloom: 0.13, vignette: 0.18, contrast: 1.10, exposure: 0.80 } },
  festival: { zh: '烟火庆典', en: 'Fireworks Festival', sub: '漫天华彩 · 灯火与歌', subEn: 'Fireworks, drones and song', m: { ...golden, zenith: '#050616', mid: '#141a40', fog: '#1e2648', fogWarm: '#54300f', cloud: 0.2, stars: 0.8, aur: 0.45, treePow: 1.0, star: 0.95, village: 1.15, snow: 0.2, dust: 0.9, pattern: 2, fireworks: 1, sat: 1.1 } },
};

/** Live copy of the current mood, with colours as linear THREE.Color. */
export type Live = { [K in keyof Mood]: Mood[K] extends string ? THREE.Color : number };
export const toLive = (m: Mood): Live => { const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(m)) o[k] = typeof v === 'string' ? new THREE.Color(v) : v; return o as Live; };
export function mixLive(o: Live, a: Live, b: Live, t: number) { for (const k of Object.keys(o) as (keyof Live)[]) { const x = o[k]; if (x instanceof THREE.Color) x.lerpColors(a[k] as THREE.Color, b[k] as THREE.Color, t); else (o as Record<string, unknown>)[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t; } }
