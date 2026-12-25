import * as THREE from 'three';
import { shader } from '../core/shared';
import { PX } from '../world/Sky';
import { ease } from '../core/rng';
import type { Anchor } from '../world/Tree';
import type { Magic } from '../fx/Magic';

export interface Wish { id: number; text: string; at: number }
const KEY = 'xmas.wishes', MAX = 60;
/** Wishes become stars, fly to a branch and stay there. Kept in this browser only. */
export class Wishes {
  list: Wish[] = []; points: THREE.Points; private pos; private a; private spots: THREE.Vector3[]; private fly: { i: number; t: number; from: THREE.Vector3; to: THREE.Vector3; done: () => void } | null = null; persisted = true;
  constructor(anchors: Anchor[], private magic: Magic) {
    // the most visible branch tips, facing the lake first
    const s = anchors.filter((a) => a.h > 0.12 && a.h < 0.86).map((a) => ({ a, k: Math.abs(Math.atan2(a.out.x, a.out.z)) + Math.random() * 0 })).sort((x, y) => x.k - y.k), sel: THREE.Vector3[] = []; for (const { a } of s) { if (sel.length >= MAX) break; const p = a.p.clone().addScaledVector(a.out, 1.25); if (sel.every((q) => q.distanceTo(p) > 2.3)) sel.push(p); } this.spots = sel;
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3); this.a = new THREE.BufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('position', this.pos); g.setAttribute('aA', this.a);
    this.points = new THREE.Points(g, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: PX }, vertexShader: 'attribute vec2 aA; varying float vA; varying float vS; uniform float uPx; void main(){ vA = aA.x; vS = aA.y; vec4 mv = viewMatrix*vec4(treeDance(position+windOffset(position)),1.); mv.xyz *= 1.-min(.5,.9/max(-mv.z,1.)); gl_Position = projectionMatrix*mv; gl_PointSize = aA.x>.001?clamp((1.9+.25*sin(uTime*2.+vS*9.))*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.),13.*uPx,90.*uPx):0.; }', fragmentShader: 'varying float vA, vS; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = length(q); if(d>1.) discard; float c = exp(-d*d*42.)*4.5+exp(-d*7.)*.5+(exp(-abs(q.x)*26.)*exp(-abs(q.y)*3.4)+exp(-abs(q.y)*26.)*exp(-abs(q.x)*3.4))*1.1; gl_FragColor = vec4(mix(vec3(1.,.72,.30),vec3(1.,.90,.72),fract(vS*3.7))*c*(1.-d)*vA*(.85+.15*sin(uTime*3.+vS*20.)),1.); }' })); this.points.frustumCulled = false; this.points.renderOrder = 9; this.points.name = 'wishes';
    try { const j = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(j)) this.list = j.filter((w) => w && typeof w.text === 'string' && Number.isFinite(w.id)).slice(-MAX); } catch { this.persisted = false; } this.sync();
  }
  private spot(i: number) { return this.spots[i % this.spots.length]; }
  private sync() { for (let i = 0; i < MAX; i++) { const w = this.list[i]; if (w) { const p = this.spot(i); this.pos.setXYZ(i, p.x, p.y, p.z); this.a.setXY(i, 1, (w.id * 0.137) % 1); } else this.a.setXY(i, 0, 0); } this.pos.needsUpdate = this.a.needsUpdate = true; }
  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.list)); this.persisted = true; } catch { this.persisted = false; } }
  position(i: number, o: THREE.Vector3) { return o.set(this.pos.getX(i), this.pos.getY(i), this.pos.getZ(i)); }
  add(text: string, from: THREE.Vector3, done: () => void) { if (this.fly) this.land(); if (this.list.length >= MAX) this.list.shift(); this.list.push({ id: Date.now() % 1e9, text, at: Date.now() }); this.save(); this.sync(); const i = this.list.length - 1; this.fly = { i, t: 0, from: from.clone(), to: this.spot(i).clone(), done }; return this.list[i]; }
  remove(i: number) { this.list.splice(i, 1); this.save(); this.sync(); }
  get flying() { return this.fly ? { p: this.position(this.fly.i, new THREE.Vector3()), k: Math.min(1, this.fly.t / 7) } : null; }
  private land() { const f = this.fly!; this.pos.setXYZ(f.i, f.to.x, f.to.y, f.to.z); this.pos.needsUpdate = true; this.fly = null; this.magic.puff(f.to, 130, 6, [1, 0.75, 0.35], 2.4); f.done(); }
  update(dt: number) { const f = this.fly; if (!f) return; f.t += dt; const k = Math.min(1, f.t / 7), e = ease(k), p = new THREE.Vector3().lerpVectors(f.from, f.to, e); p.y += Math.sin(k * Math.PI) * 7; const a = k * 9, R = Math.sin(k * Math.PI) * 5; p.x += Math.sin(a) * R; p.z += Math.cos(a) * R * 0.5 + Math.sin(k * Math.PI) * 7; this.pos.setXYZ(f.i, p.x, p.y, p.z); this.pos.needsUpdate = true; this.magic.puff(p, 3, 0.9, [1, 0.72, 0.32], 2); if (k >= 1) this.land(); }
}
