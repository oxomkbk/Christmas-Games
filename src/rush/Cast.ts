import * as THREE from 'three';
import type { Envs } from '../world/Env';
import { Rider, RIDERS } from './Rider';

/** All five riders at once, for the opening and the curtain call. The player's own always goes first. */
export class Cast {
  riders: Rider[]; private want = 0;
  constructor(env: Envs) { this.riders = RIDERS.map((_, i) => { const r = new Rider(env, 22); r.pick(i); return r; }); }
  addTo(s: THREE.Object3D) { this.riders.forEach((r) => r.addTo(s)); }
  lead(which: number) { this.want = which; }
  /** Rider number `i` in line. */
  at(i: number) { return this.riders[(this.want + i) % this.riders.length]; }
  show(v: boolean) { this.riders.forEach((r) => r.show(v)); }
}
