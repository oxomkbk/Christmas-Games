import * as THREE from 'three';
import { FIELD, U } from '../core/shared';
import { clamp } from '../core/rng';

/**
 * Baked village lighting. Hundreds of lamps, windows and candles are splatted into a
 * top-down irradiance map plus a direction map; every material samples it (see worldLight()).
 * That lights snow, walls and props for the price of two texture reads and zero dynamic lights.
 */
const N = 1024;
export class LightField {
  private L = new Float32Array(N * N * 4);
  private D = new Float32Array(N * N * 4);
  private W = new Float32Array(N * N);
  ground: CanvasRenderingContext2D;
  count = 0;
  constructor() {
    const c = document.createElement('canvas'); c.width = c.height = N;
    this.ground = c.getContext('2d', { willReadFrequently: true })!;
    this.ground.fillStyle = '#000'; this.ground.fillRect(0, 0, N, N);
    this.ground.setTransform(N / FIELD, 0, 0, N / FIELD, N / 2, N / 2);
    this.ground.globalCompositeOperation = 'lighter';
  }
  /** facing: optional outward direction (radians) so windows only light what is in front. */
  add(x: number, y: number, z: number, color: THREE.ColorRepresentation, power: number, radius: number, facing?: number) {
    this.count++;
    const c = new THREE.Color(color), s = FIELD / N;
    const cx = (x / FIELD + 0.5) * N, cz = (z / FIELD + 0.5) * N, R = radius / s;
    const fx = facing === undefined ? 0 : Math.sin(facing), fz = facing === undefined ? 0 : Math.cos(facing);
    for (let j = Math.max(0, Math.floor(cz - R)); j < Math.min(N, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(N, cx + R); i++) {
      const dx = (i + 0.5 - cx) * s, dz = (j + 0.5 - cz) * s, d2 = dx * dx + dz * dz, d = Math.sqrt(d2);
      if (d > radius) continue;
      let f = facing === undefined ? 1 : clamp((dx * fx + dz * fz) / (d + 0.4) * 1.3 + 0.28);
      const e = 1 - d / radius; f *= (power * e * e) / (1 + d2 * 0.16);
      if (f <= 0) continue;
      const k = j * N + i, q = k * 4;
      this.L[q] += c.r * f; this.L[q + 1] += c.g * f; this.L[q + 2] += c.b * f;
      const l = 1 / (d + 0.6);
      this.D[q] -= dx * l * f; this.D[q + 1] -= dz * l * f; this.D[q + 2] += y * f; this.W[k] += f;
    }
  }
  /** Contact shadow under an object (blue channel). */
  shade(x: number, z: number, r: number, a = 0.6) {
    const g = this.ground, q = g.createRadialGradient(x, z, r * 0.35, x, z, r * 1.35);
    q.addColorStop(0, `rgba(0,0,255,${a})`); q.addColorStop(1, 'rgba(0,0,255,0)');
    g.fillStyle = q; g.beginPath(); g.arc(x, z, r * 1.35, 0, 7); g.fill();
  }
  shadeRect(x: number, z: number, w: number, d: number, rot: number, a = 0.8) {
    const g = this.ground; g.save(); g.translate(x, z); g.rotate(-rot);
    for (let i = 0; i < 5; i++) { const e = i * 0.55; g.fillStyle = `rgba(0,0,255,${a / 5})`; g.fillRect(-w / 2 - e, -d / 2 - e, w + 2 * e, d + 2 * e); }
    g.restore();
  }
  /** Paving (red channel) along a polyline, or packed snow (green channel). */
  road(p: [number, number][], w: number, ch: 'r' | 'g' = 'r', a = 1) {
    const g = this.ground; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = ch === 'r' ? `rgba(255,0,0,${a / 4})` : `rgba(0,255,0,${a / 4})`; g.lineWidth = w * (0.55 + 0.2 * i);
      g.beginPath(); p.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
    }
  }
  bake() {
    const H = THREE.DataUtils.toHalfFloat, l = new Uint16Array(N * N * 4), d = new Uint16Array(N * N * 4);
    for (let k = 0; k < N * N; k++) {
      const q = k * 4, w = Math.max(this.W[k], 1e-5);
      const pk = Math.max(this.L[q], this.L[q + 1], this.L[q + 2]), kn = 1 / (1 + pk * 0.17); // soft knee: never burn out the snow
      for (let c = 0; c < 3; c++) l[q + c] = H(this.L[q + c] * kn);
      l[q + 3] = H(1); d[q] = H(this.D[q] / w); d[q + 1] = H(this.D[q + 1] / w); d[q + 2] = H(clamp(this.D[q + 2] / w / 20)); d[q + 3] = H(1);
    }
    const mk = (a: Uint16Array) => { const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    U.uLightMap.value = mk(l); U.uLightDir.value = mk(d);
    const t = new THREE.CanvasTexture(this.ground.canvas); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
    this.L = this.D = this.W = new Float32Array(0);
    return t;
  }
}
