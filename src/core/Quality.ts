import * as THREE from 'three';
export type Tier = 'ultra' | 'high' | 'balanced' | 'mobile' | 'low';
export interface Q { /** finest canvas, in dots per css pixel and in million dots */ out: number; outA: number; /** the same for the picture before sharpening */ pr: number; inA: number; msaa: number; ao: boolean; reflect: number; every: number; shadow: number; density: number; tree: number; snow: number; bloom: number; steps: number; fw: number }
export const TIERS: Record<Tier, Q> = {
  ultra: { out: 2, outA: 8.4, pr: 2, inA: 5.2, msaa: 4, ao: true, reflect: 1280, every: 1, shadow: 4096, density: 1, tree: 1, snow: 1, bloom: 6, steps: 48, fw: 1 },
  high: { out: 2, outA: 5.2, pr: 1.6, inA: 3.2, msaa: 4, ao: true, reflect: 1024, every: 1, shadow: 2048, density: 1, tree: 1, snow: 0.85, bloom: 6, steps: 40, fw: 1 },
  balanced: { out: 2, outA: 3.7, pr: 1.3, inA: 1.9, msaa: 4, ao: false, reflect: 640, every: 2, shadow: 2048, density: 0.8, tree: 0.86, snow: 0.6, bloom: 6, steps: 30, fw: 0.75 },
  mobile: { out: 2, outA: 2.4, pr: 1.6, inA: 1.0, msaa: 4, ao: false, reflect: 0, every: 1, shadow: 1024, density: 0.5, tree: 0.72, snow: 0.38, bloom: 5, steps: 22, fw: 0.55 },
  low: { out: 1.5, outA: 1.5, pr: 1, inA: 0.62, msaa: 2, ao: false, reflect: 0, every: 1, shadow: 1024, density: 0.45, tree: 0.66, snow: 0.25, bloom: 5, steps: 16, fw: 0.4 },
};
export const ORDER: Tier[] = ['ultra', 'high', 'balanced', 'mobile', 'low'];
export function detect(r: THREE.WebGLRenderer): Tier {
  const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); const coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 4;
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'low'; if (coarse || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return mem <= 3 || cores <= 4 ? 'low' : 'mobile';
  if (/RTX\s?(3[089]|4|5)|RX\s?(6[89]|7[89]|9)\d|M[1-9]\s?(Max|Ultra)/i.test(n)) return 'ultra'; if (/RTX|GTX\s?1[06]|RX\s?[5-9]\d{2,3}|Apple M|Arc|Radeon Pro/i.test(n)) return 'high'; if (/Intel|UHD|Iris|HD Graphics|Mali|Adreno/i.test(n)) return 'balanced'; return 'high';
}
/**
 * Keeps the picture moving. The first guess comes from a speed test while loading; after that it counts late frames.
 * While somebody is playing it may only make the inner picture lighter, never touch anything that has to be rebuilt.
 */
export class Adaptive {
  scale = 1; fps = 60; enabled = true; playing = false; private T = 0; private n = 0; private late = 0; private cool = 1.5; private good = 0; private ups = 0; private before = 0; private stuck = 0;
  /** `change(true)` asks for a simpler tier. */
  sample(dt: number, change: (drop: boolean) => void) {
    if (dt <= 0 || dt > 0.4) return; this.T += dt; this.n++; if (dt > 0.0245) this.late++; if (this.T < 0.75) return; const ms = (this.T / this.n) * 1000, late = this.late / this.n; this.fps = 1000 / ms; const span = this.T; this.T = this.n = this.late = 0; if (!this.enabled) return; if ((this.cool -= span) > 0) return;
    if (late > 0.14) {
      // the last cut bought nothing: the screen or the processor sets the pace, so give the sharpness back
      if (this.before && ms > this.before * 0.93 && ++this.stuck > 1) { this.scale = Math.min(1, this.scale / 0.72); this.before = 0; this.cool = 1e9; change(false); return; }
      this.good = 0; this.before = ms; this.cool = 1.1; if (this.scale > 0.56) { this.scale = Math.max(0.55, this.scale * (ms > 30 ? 0.76 : 0.86)); change(false); } else if (!this.playing) { this.scale = 0.85; change(true); }
    } else { this.before = 0; this.good += span; if (this.good > 9 && !this.playing && late < 0.02 && this.scale < 1 && this.ups < 2) { this.ups++; this.good = 0; this.scale = Math.min(1, this.scale * 1.15); this.cool = 2; change(false); } }
  }
  reset() { this.scale = 1; this.cool = 1.5; this.ups = this.good = this.before = this.stuck = 0; }
}
