import * as THREE from 'three';
import { Rng, clamp, fbm, noise2, smooth, TAU } from '../core/rng';

/** Every texture is painted at start-up: nothing to download, nothing to break. */

let aniso = 8;
export const setAnisotropy = (a: number) => { aniso = a; };

function wrap(t: THREE.Texture, srgb: boolean) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
export function data(n: number, f: (u: number, v: number, o: number[]) => void, srgb = false) {
  const a = new Uint8Array(n * n * 4), o = [0, 0, 0, 1];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    o[3] = 1; f(x / n, y / n, o);
    const i = (y * n + x) * 4;
    a[i] = clamp(o[0]) * 255; a[i + 1] = clamp(o[1]) * 255; a[i + 2] = clamp(o[2]) * 255; a[i + 3] = clamp(o[3]) * 255;
  }
  return wrap(new THREE.DataTexture(a, n, n, THREE.RGBAFormat), srgb);
}
function normalFrom(h: Float32Array, n: number, k: number) {
  const a = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)];
    const d = h[((y + n - 1) % n) * n + x], u = h[((y + 1) % n) * n + x];
    let nx = (l - r) * k, ny = (d - u) * k; const m = 1 / Math.hypot(nx, ny, 1); nx *= m; ny *= m;
    const i = (y * n + x) * 4;
    a[i] = (nx * 0.5 + 0.5) * 255; a[i + 1] = (ny * 0.5 + 0.5) * 255; a[i + 2] = (m * 0.5 + 0.5) * 255; a[i + 3] = 255;
  }
  return wrap(new THREE.DataTexture(a, n, n, THREE.RGBAFormat), false);
}
function field(n: number, f: (u: number, v: number) => number) {
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = f(x / n, y / n);
  return h;
}
export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap?: THREE.Texture }
function surface(n: number, k: number, h: (u: number, v: number) => number, c: (u: number, v: number, h: number, o: number[]) => void): Surface {
  const H = field(n, h);
  const map = data(n, (u, v, o) => c(u, v, H[Math.round(v * n) * n + Math.round(u * n)], o), true);
  return { map, normalMap: normalFrom(H, n, k) };
}

/** RGBA tiling noise: smooth fbm, fine fbm, ridged, white. Used by most shaders. */
export function noiseTexture() {
  const r = new Rng(5);
  return data(256, (u, v, o) => {
    o[0] = 0.5 + 0.62 * fbm(u * 4, v * 4, 5, 4);
    o[1] = 0.5 + 0.62 * fbm(u * 8 + 3, v * 8 + 1, 5, 8);
    o[2] = 1 - Math.abs(fbm(u * 5 + 9, v * 5, 4, 5)) * 2.2;
    o[3] = r.next();
  });
}
export const snowSurface = (): Surface => surface(512, 3.2,
  (u, v) => fbm(u * 6, v * 6, 6, 6, 0.55) + 0.18 * noise2(u * 96, v * 96, 96) + 0.1 * noise2(u * 180, v * 180, 180),
  (u, v, h, o) => { const c = 0.9 + h * 0.1; o[0] = c * 0.965; o[1] = c * 0.98; o[2] = c; });

export const plaster = (): Surface => surface(256, 2.2,
  (u, v) => fbm(u * 10, v * 10, 5, 10, 0.6),
  (u, v, h, o) => { const s = 0.86 + h * 0.16 + 0.12 * fbm(u * 3, v * 3, 4, 3); o[0] = s; o[1] = s * 0.985; o[2] = s * 0.955; });

export const wood = (): Surface => surface(256, 3.5,
  (u, v) => {
    const pl = Math.floor(u * 6), e = Math.abs(((u * 6) % 1) - 0.5) * 2;
    const g = fbm(u * 48 + pl * 7, v * 3 + pl * 3.7, 4, 0) * 0.5;
    return g * 0.55 - smooth(0.9, 1, e) * 0.9;
  },
  (u, v, h, o) => {
    const pl = Math.floor(u * 6), t = 0.62 + 0.18 * Math.sin(pl * 12.9) + h * 0.55;
    t2(o, t);
  });
const t2 = (o: number[], t: number) => { const q = t * 1.18; o[0] = q; o[1] = q * 1.02; o[2] = q * 1.0; };

function cells(cols: number, rows: number, jit: number, seed: number) {
  const r = new Rng(seed), rnd: number[] = [];
  for (let i = 0; i < 4096; i++) rnd.push(r.next());
  return (u: number, v: number) => {
    const row = Math.floor(v * rows), off = (row % 2) * 0.5 + rnd[row * 7 % 4096] * jit;
    const x = u * cols + off, c = ((Math.floor(x) % cols) + cols) % cols;
    const fx = x - Math.floor(x), fy = v * rows - row;
    const id = rnd[(row * 61 + c * 17) % 4096];
    const n = noise2(u * 34, v * 34, 34) * 0.05;
    const d = Math.min(Math.min(fx, 1 - fx) * (rows / cols) * 1.6, Math.min(fy, 1 - fy)) + n;
    return { d, id };
  };
}
export const stone = (): Surface => {
  const c = cells(6, 10, 0.3, 3);
  return surface(512, 5,
    (u, v) => { const k = c(u, v); return smooth(0.02, 0.18, k.d) * (0.75 + k.id * 0.25) + 0.16 * fbm(u * 24, v * 24, 4, 24); },
    (u, v, h, o) => { const k = c(u, v), t = (0.60 + k.id * 0.26) * (0.68 + 0.32 * smooth(0.0, 0.14, k.d)) + 0.1 * fbm(u * 16, v * 16, 4, 16); o[0] = t; o[1] = t * 0.97; o[2] = t * 0.93; });
};
export const cobble = (): Surface => {
  const c = cells(10, 14, 0.5, 11);
  return surface(512, 6,
    (u, v) => { const k = c(u, v); return Math.sqrt(smooth(0.0, 0.42, k.d)) * (0.8 + k.id * 0.2) + 0.08 * fbm(u * 30, v * 30, 3, 30); },
    (u, v, h, o) => { const k = c(u, v), t = (0.42 + k.id * 0.24) * (0.45 + 0.55 * smooth(0.0, 0.2, k.d)) + 0.05 * fbm(u * 20, v * 20, 3, 20); o[0] = t; o[1] = t * 0.98; o[2] = t; });
};
export const roofTile = (): Surface => surface(256, 6,
  (u, v) => { const row = Math.floor(v * 10), x = u * 12 + (row % 2) * 0.5, fx = x - Math.floor(x), fy = v * 10 - row; return (1 - fy) * 0.7 * Math.sqrt(clamp(1 - Math.pow(Math.abs(fx - 0.5) * 2, 6))); },
  (u, v, h, o) => { const row = Math.floor(v * 10), x = Math.floor(u * 12 + (row % 2) * 0.5) % 12, t = 0.36 + 0.14 * Math.sin(x * 37.1 + row * 91.7) + h * 0.2; o[0] = t; o[1] = t * 0.66; o[2] = t * 0.55; });

export const bark = (): Surface => surface(256, 7,
  (u, v) => 1 - Math.abs(fbm(u * 10, v * 3, 5, 0)) * 2.4 + 0.2 * fbm(u * 40, v * 20, 3, 0),
  (u, v, h, o) => { const t = 0.16 + clamp(h) * 0.24; o[0] = t * 1.05; o[1] = t * 0.82; o[2] = t * 0.64; });

export const velvet = () => data(128, (u, v, o) => { const t = 0.85 + 0.15 * fbm(u * 30, v * 30, 3, 30); o[0] = o[1] = o[2] = t; }, true);

/** Spruce spray: rgb = needles, a = coverage. Second texture: r = snow, g = depth. */
export function sprayTextures(): { map: THREE.Texture; aux: THREE.Texture } {
  const W = 512, H = 1024;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true })!; };
  const g = mk(), s = mk(), d = mk(), r = new Rng(77);
  g.lineCap = s.lineCap = d.lineCap = 'round';
  s.fillStyle = '#000'; s.fillRect(0, 0, W, H); d.fillStyle = '#000'; d.fillRect(0, 0, W, H);
  type T = { x0: number; y0: number; x1: number; y1: number; bend: number; n: number; nl: number; lay: number };
  const twig = (t: T) => {
    const pts: number[][] = [];
    for (let i = 0; i <= 20; i++) {
      const k = i / 20, dx = t.x1 - t.x0, dy = t.y1 - t.y0;
      pts.push([t.x0 + dx * k - dy * t.bend * Math.sin(k * Math.PI), t.y0 + dy * k + dx * t.bend * Math.sin(k * Math.PI)]);
    }
    for (let i = 0; i < t.n; i++) {
      const k = Math.pow(r.next(), 0.92), f = k * 20, j = Math.min(19, Math.floor(f)), q = f - j;
      const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * q, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * q;
      const a0 = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]);
      const side = r.sign(), a = a0 + side * r.range(0.35, 1.05) * (1 - k * 0.45);
      const l = t.nl * r.range(0.6, 1.1) * (1 - 0.35 * k * k);
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
      const L = t.lay * r.range(0.55, 1.1) * (0.72 + 0.5 * k), w = r.range(1.7, 2.9);
      const hue = r.range(118, 158), sat = r.range(24, 42);
      g.strokeStyle = `hsl(${hue},${sat}%,${9 + 23 * L}%)`; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      d.strokeStyle = `rgb(${0},${Math.round(255 * clamp(L))},0)`; d.lineWidth = w; d.beginPath(); d.moveTo(x, y); d.lineTo(x2, y2); d.stroke();
    }
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 3.2; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    // snow lies in clumps along the twig
    for (let i = 0; i < 26; i++) {
      const j = r.int(0, 19), p = pts[j];
      if (noise2(p[0] * 0.013 + 4, p[1] * 0.013) < -0.12) continue;
      const R = r.range(8, 21) * (1 - j / 34), sx = p[0] + r.range(-5, 5), sy = p[1] + r.range(-5, 5), q = s.createRadialGradient(sx, sy, 0, sx, sy, R); // soft-edged drifts
      q.addColorStop(0, `rgba(255,255,255,${r.range(0.5, 0.85)})`); q.addColorStop(0.55, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)');
      s.fillStyle = q; s.beginPath(); s.arc(sx, sy, R, 0, TAU); s.fill();
    }
  };
  // two passes: shadowed under-layer, then bright top layer
  for (let lay = 0; lay < 2; lay++) {
    const n = lay ? 15 : 12, L = lay ? 1 : 0.5;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.4) / n, y = H - 14 - k * (H - 190), len = (lay ? 215 : 235) * Math.pow(1 - k, 0.55) * (0.55 + 0.45 * smooth(0, 0.16, k)) + 26;
      for (const sd of [-1, 1]) {
        const a = (52 - 16 * k + r.range(-7, 7)) * Math.PI / 180, l = len * r.range(0.84, 1.08), yy = y + r.range(-14, 14);
        twig({ x0: W / 2, y0: yy, x1: W / 2 + sd * Math.sin(a) * l, y1: yy - Math.cos(a) * l, bend: sd * r.range(0.02, 0.12), n: Math.round(140 + l * 1.5), nl: 27, lay: L * r.range(0.8, 1.1) });
      }
    }
  }
  twig({ x0: W / 2, y0: H - 4, x1: W / 2 + 6, y1: 26, bend: 0.015, n: 900, nl: 30, lay: 1.05 });
  // bleed colour into transparent texels so mip-maps never show a halo
  const src = g.getImageData(0, 0, W, H), px = src.data, sn = s.getImageData(0, 0, W, H).data, dp = d.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4), aux = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, a = px[i + 3] / 255, k = a > 0.02 ? 1 : 0;
    out[o] = k ? px[i] : 24; out[o + 1] = k ? px[i + 1] : 40; out[o + 2] = k ? px[i + 2] : 30; out[o + 3] = px[i + 3];
    aux[o] = sn[i]; aux[o + 1] = dp[i + 1]; aux[o + 3] = 255;
  }
  const fin = (b: Uint8Array, srgb: boolean) => { const t = wrap(new THREE.DataTexture(b, W, H, THREE.RGBAFormat), srgb); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  return { map: fin(out, true), aux: fin(aux, false) };
}

/** Window atlas, 4 x 4: warm interiors with curtains, candles, trees, mullions and frost. */
export function windowAtlas(): THREE.CanvasTexture {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S * 4;
  const g = c.getContext('2d')!, r = new Rng(9);
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * S, y = Math.floor(i / 4) * S;
    g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x, y);
    const warm = r.range(32, 44);
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, `hsl(${warm},88%,46%)`); bg.addColorStop(0.55, `hsl(${warm + 5},92%,60%)`); bg.addColorStop(1, `hsl(${warm - 8},80%,30%)`);
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const lx = r.range(60, 190), ly = r.range(50, 100), lg = g.createRadialGradient(lx, ly, 2, lx, ly, 150);
    lg.addColorStop(0, 'rgba(255,246,214,1)'); lg.addColorStop(0.2, 'rgba(255,220,150,.7)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = lg; g.fillRect(0, 0, S, S);
    // furniture silhouettes and shelves
    g.fillStyle = 'rgba(72,28,8,.5)';
    for (let k = 0; k < 4; k++) g.fillRect(r.range(0, 210), r.range(150, 215), r.range(24, 80), 110);
    g.fillRect(0, r.range(60, 90), r.range(40, 90), 6);
    if (i % 4 === 1) { // a little tree in the window
      const cx = r.range(90, 170); g.fillStyle = 'rgba(20,44,22,.9)';
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(cx, 84 + k * 26); g.lineTo(cx - 22 - k * 13, 140 + k * 28); g.lineTo(cx + 22 + k * 13, 140 + k * 28); g.fill(); }
      for (let k = 0; k < 26; k++) { g.fillStyle = r.pick(['#fff2b0', '#ffb070', '#ff6a50']); const yy = r.range(110, 245), w = (yy - 84) * 0.36; g.beginPath(); g.arc(cx + r.range(-w, w), yy, 3, 0, TAU); g.fill(); }
    }
    if (i % 4 === 2) for (let k = 0; k < 5; k++) { const cx = 40 + k * 44, h = 34 - Math.abs(k - 2) * 8; g.fillStyle = '#fff3da'; g.fillRect(cx - 4, S - h - 10, 8, h); const q = g.createRadialGradient(cx, S - h - 20, 1, cx, S - h - 20, 22); q.addColorStop(0, '#fffbe6'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(cx - 24, S - h - 44, 48, 48); }
    // curtains
    if (i % 3 !== 2) for (const sd of [0, 1]) {
      const w = r.range(34, 66); g.save(); if (sd) { g.translate(S, 0); g.scale(-1, 1); }
      const cg = g.createLinearGradient(0, 0, w, 0); cg.addColorStop(0, 'rgba(150,70,34,.9)'); cg.addColorStop(0.5, 'rgba(226,150,84,.75)'); cg.addColorStop(1, 'rgba(176,90,44,.85)');
      g.fillStyle = cg; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 1.5, 0); g.quadraticCurveTo(w * 1.1, 130, w * 0.55, 170); g.lineTo(w * 0.8, S); g.lineTo(0, S); g.fill(); g.restore();
    }
    // frost in the corners
    for (let k = 0; k < 420; k++) {
      const t = r.next(), corner = r.int(0, 3), d = Math.pow(r.next(), 1.9) * 84;
      const px = corner & 1 ? S - d * t : d * t, py = corner & 2 ? S - d * (1 - t) : d * (1 - t);
      g.strokeStyle = `rgba(214,232,255,${0.4 * (1 - d / 84)})`; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); const a = r.next() * TAU; g.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9); g.stroke();
    }
    // mullions
    g.fillStyle = '#2a1a10';
    const cols = i % 2 ? 2 : 3, rows = i % 5 === 0 ? 2 : 3;
    for (let k = 1; k < cols; k++) g.fillRect((k * S) / cols - 5, 0, 10, S);
    for (let k = 1; k < rows; k++) g.fillRect(0, (k * S) / rows - 4, S, 8);
    g.strokeStyle = '#2a1a10'; g.lineWidth = 16; g.strokeRect(0, 0, S, S);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
export function softDot() {
  return canvasTexture(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false);
}
/** Four snow crystals in a 2 x 2 atlas. */
export function flakeAtlas() {
  return canvasTexture(256, 256, (g) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(64 + (i % 2) * 128, 64 + (i >> 1) * 128);
      const q = g.createRadialGradient(0, 0, 0, 0, 0, 56); q.addColorStop(0, `rgba(255,255,255,${i === 3 ? 0.95 : 0.5})`); q.addColorStop(0.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q; g.fillRect(-60, -60, 120, 120);
      if (i < 3) for (let a = 0; a < 6; a++) {
        g.rotate(Math.PI / 3); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 50); g.stroke(); g.lineWidth = 3;
        for (const [y, l] of [[[18, 12], [32, 14]], [[14, 9], [25, 15], [37, 9]], [[28, 18]]][i]) { g.beginPath(); g.moveTo(-l, y + l * 0.7); g.lineTo(0, y); g.lineTo(l, y + l * 0.7); g.stroke(); }
      }
      g.restore();
    }
  }, false);
}
