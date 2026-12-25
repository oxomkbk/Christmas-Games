import * as THREE from 'three';
import { TAU } from '../core/rng';

/** A long row of things in order of beat, of which only the stretch around the rider is sent to be drawn. */
export class Stretch {
  private i0 = -1; private i1 = -1; private full: { a: THREE.InstancedBufferAttribute; all: Float32Array }[] = [];
  constructor(private beats: ArrayLike<number>, attrs: THREE.InstancedBufferAttribute[], private set: (n: number) => void, private behind = 1.6, private ahead = 14) { for (const a of attrs) { a.setUsage(THREE.DynamicDrawUsage); this.full.push({ a, all: (a.array as Float32Array).slice() }); } }
  /** Change one number of one thing. */
  poke(k: number, i: number, c: number, v: number) { const f = this.full[k], s = f.a.itemSize; f.all[i * s + c] = v; if (i >= this.i0 && i < this.i1) { f.a.array[(i - this.i0) * s + c] = v; f.a.needsUpdate = true; } }
  update(b: number) { const B = this.beats, n = B.length; let i = Math.max(0, this.i0); if (i >= n || (i > 0 && B[i - 1] > b - this.behind)) i = 0; while (i < n && B[i] < b - this.behind) i++; let j = i; while (j < n && B[j] < b + this.ahead) j++; if (i === this.i0 && j === this.i1) return; this.i0 = i; this.i1 = j; for (const f of this.full) { const s = f.a.itemSize; (f.a.array as Float32Array).set(f.all.subarray(i * s, j * s)); f.a.clearUpdateRanges(); f.a.addUpdateRange(0, (j - i) * s); f.a.needsUpdate = true; } this.set(j - i); }
}

/**
 * Things that stand around the tree, cut into wedges. A wedge on the far side is hidden by the tree itself and is not drawn;
 * one that is far away swaps to a simpler shape with the same number of leaves, so nothing thins out.
 */
export class Wedges {
  private W: { m: THREE.InstancedMesh; a: number; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [];
  constructor(src: THREE.InstancedMesh, far: THREE.BufferGeometry, private at: number, parent: THREE.Object3D, n = 10) {
    const M = new THREE.Matrix4(), L: number[][] = Array.from({ length: n }, () => []); for (let i = 0; i < src.count; i++) { src.getMatrixAt(i, M); const a = (Math.atan2(M.elements[12], M.elements[14]) + TAU) % TAU; L[Math.min(n - 1, Math.floor((a / TAU) * n))].push(i); }
    const inst = Object.entries(src.geometry.attributes).filter(([, a]) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) as [string, THREE.InstancedBufferAttribute][];
    L.forEach((l, k) => {
      if (!l.length) return; const cut = (g: THREE.BufferGeometry, A: Record<string, THREE.InstancedBufferAttribute>) => { const o = new THREE.BufferGeometry(); o.index = g.index; for (const [n2, a] of Object.entries(g.attributes)) if (!(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) o.setAttribute(n2, a); for (const n2 in A) o.setAttribute(n2, A[n2]); return o; };
      const A: Record<string, THREE.InstancedBufferAttribute> = {}; for (const [n2, a] of inst) { const s = a.itemSize, f = new Float32Array(l.length * s); l.forEach((q, j) => { for (let c = 0; c < s; c++) f[j * s + c] = a.array[q * s + c]; }); A[n2] = new THREE.InstancedBufferAttribute(f, s); }
      const gn = cut(src.geometry, A), gf = cut(far, A), m = new THREE.InstancedMesh(gn, src.material, l.length); l.forEach((q, j) => { src.getMatrixAt(q, M); m.setMatrixAt(j, M); });
      // the tree sways and dances: leave room around the wedge
      gn.computeBoundingSphere(); m.computeBoundingSphere(); m.boundingSphere!.radius += 5; m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; m.name = src.name; m.renderOrder = src.renderOrder; if (src.customDepthMaterial) m.customDepthMaterial = src.customDepthMaterial; parent.add(m); this.W.push({ m, a: ((k + 0.5) / n) * TAU, near: gn, far: gf });
    }); parent.remove(src);
  }
  /** @param all shadows are being drawn, so every wedge must be there */
  update(cam: THREE.Vector3, all: boolean, lift = 0) {
    const d = Math.hypot(cam.x, cam.z), az = Math.atan2(cam.x, cam.z), far = Math.hypot(d, Math.max(0, cam.y - 40)) > this.at, above = cam.y - lift > 30 + d * 0.9 || d < 17;
    for (const w of this.W) { w.m.visible = all || above || Math.cos(az - w.a) > -0.42; const g = far ? w.far : w.near; if (w.m.geometry !== g) w.m.geometry = g; }
  }
}
