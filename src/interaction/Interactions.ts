import * as THREE from 'three';
import type { World } from '../world/World';
import type { Wishes } from './Wishes';
import { TREE } from '../world/Tree';

export interface Pick { kind: string; p: THREE.Vector3; mesh?: THREE.InstancedMesh; index?: number; wish?: number; id?: number }
/** Forgiving screen-space picking: the nearest interesting thing to the pointer, front-facing only. */
export class Interactions {
  private items: Pick[] = []; private v = new THREE.Vector3(); private o = new THREE.Vector3();
  constructor(private w: World, private wishes: Wishes) { const m = new THREE.Matrix4(); for (const { mesh, kind } of w.tree.pick) { if (kind === 'icicle') continue; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const p = new THREE.Vector3().setFromMatrixPosition(m), s = m.getMaxScaleOnAxis(); p.y -= s; this.items.push({ kind, p, mesh, index: i }); } } for (const h of w.hots) this.items.push({ kind: h.kind, p: h.p, id: h.id }); }
  pick(x: number, y: number, W: number, H: number, cam: THREE.PerspectiveCamera, touch: boolean): Pick | null {
    const px = (p: THREE.Vector3) => { this.v.copy(p).project(cam); return this.v.z > 1 || this.v.z < -1 ? 1e9 : Math.hypot((this.v.x * 0.5 + 0.5) * W - x, (-this.v.y * 0.5 + 0.5) * H - y); }, k = H / (2 * Math.tan((cam.fov * Math.PI) / 360)); let best: Pick | null = null, bs = 1e9; const c = cam.position, base = touch ? 22 : 13;
    { const p = this.o.set(0, TREE.starY, 0), d = c.distanceTo(p), q = px(p); if (q < Math.max(26, (3.1 * k) / d)) return { kind: 'treeStar', p: p.clone() }; }
    for (let i = 0; i < this.wishes.list.length; i++) { const p = this.wishes.position(i, new THREE.Vector3()); if (p.x * (c.x - p.x) + p.z * (c.z - p.z) < 0) continue; const q = px(p); if (q < base + 5 && q - 8 < bs) { bs = q - 8; best = { kind: 'wish', p, wish: i }; } }
    for (const it of this.items) { const tree = !!it.mesh; if (tree && it.p.x * (c.x - it.p.x) + it.p.z * (c.z - it.p.z) < -2) continue; const d = c.distanceTo(it.p); if (!tree && d > 150) continue; const R = tree ? 0.7 : it.kind === 'carousel' || it.kind === 'fountain' ? 3 : 1.1, lim = Math.max(tree ? base * 0.8 : base, (R * k) / d); const q = px(it.p); if (q > lim) continue; const s = q / lim * 12 + d * 0.04 - (tree ? 0 : 1); if (s < bs) { bs = s; best = it; } } return best;
  }
  /** Small, satisfying physical response on the thing that was touched. */
  private anim: { it: Pick; t: number; m: THREE.Matrix4 }[] = [];
  nudge(it: Pick) { if (!it.mesh || it.index === undefined || this.anim.some((a) => a.it === it)) return; const m = new THREE.Matrix4(); it.mesh.getMatrixAt(it.index, m); this.anim.push({ it, t: 0, m }); }
  update(dt: number) { for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const e = Math.exp(-a.t * 1.7), s = 1 + 0.38 * e * Math.sin(Math.min(1, a.t * 3) * Math.PI), r = new THREE.Matrix4().makeRotationZ(Math.sin(a.t * 9) * 0.55 * e).multiply(new THREE.Matrix4().makeRotationX(Math.cos(a.t * 8) * 0.25 * e)).multiply(new THREE.Matrix4().makeScale(s, s, s)); a.it.mesh!.setMatrixAt(a.it.index!, a.t > 3 ? a.m : a.m.clone().multiply(r)); a.it.mesh!.instanceMatrix.needsUpdate = true; if (a.t > 3) this.anim.splice(i, 1); } }
}
