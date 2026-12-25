/** Seeded random numbers, so the world is identical on every visit. */
export class Rng {
  private s: number;
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 0.866; }
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ease = (t: number) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const TAU = Math.PI * 2;

/* ---------- gradient noise ---------- */
const P = new Uint8Array(512);
{
  const r = new Rng(20241225);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const G: number[][] = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)]);

/** 2D gradient noise in about [-1, 1]; `per` > 0 makes it tile with that period. */
export function noise2(x: number, y: number, per = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const w = (n: number) => (per > 0 ? ((n % per) + per) % per : n) & 255;
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  const g = (a: number, b: number, dx: number, dy: number) => { const v = G[P[P[a] + b] & 15]; return v[0] * dx + v[1] * dy; };
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = g(x0, y0, xf, yf), b = g(x1, y0, xf - 1, yf), c = g(x0, y1, xf, yf - 1), d = g(x1, y1, xf - 1, yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}
export function fbm(x: number, y: number, oct = 5, per = 0, gain = 0.5): number {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y, per); n += a; a *= gain; x = x * 2; y = y * 2; per *= 2; if (!per) { x += 17.3; y -= 9.1; } }
  return s / n;
}
export function ridged(x: number, y: number, oct = 6): number {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x, y));
    n *= n * w; w = clamp(n * 1.8);
    s += n * a; a *= 0.5; x = x * 2.03 + 31.7; y = y * 2.03 - 11.9;
  }
  return s;
}
