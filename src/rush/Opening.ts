import * as THREE from 'three';
import type { App } from '../App';
import type { View } from '../cinema/Director';
import { clamp, lerp, Rng, smooth, TAU } from '../core/rng';
import { shader, U } from '../core/shared';
import { TREE, treeRadius } from '../world/Tree';
import type { Cards } from './Cards';
import type { Cast } from './Cast';
import { frame, type Frame } from './Path';
import type { Act, Snowballs, Thief } from './Thief';
import { M, soloMat, Toy } from './Toy';
import { RU } from './Track';
import { Gate, PLACES } from './Worlds';

/** Beats from the first note to the start of the ride. Sixteen for the crime, then the chase: five loops of ribbon, one to a bar. */
export const INTRO = 40, WIND = 20;
const CHASE = 24, GAP = 0.62, A0 = -Math.PI / 2, HOLD = new THREE.Vector3(0, 13.8, 38), DOOR = new THREE.Vector3(0, 17, 26);
const POPS = [-29, -28, -27, -26, -25], CARD = [-31, -29.9], ROLL = [5, 11.2], TOTEM = [11.2, 16.8];
/** When things are heard, in beats. */
type Cue = [number, () => void];

/**
 * Somebody small comes for the star. Three tugs, a pop, a wanted poster, and the lights go out; then five baubles burst, a poster to each beat, and the title lands.
 * It is cut like a film: close on faces, and every cut falls on a beat.
 * The chase winds down the tree, every loop wider than the one above it.
 * What keeps it easy on the stomach: they circle, the camera does not. It never rolls, never turns aside; it only sinks beside them, and draws back.
 */
export class Opening {
  group = new THREE.Group(); private u = { uS: { value: -1 }, uEnd: { value: 1 } }; private f = frame(); private g = frame(); private lamps: THREE.InstancedMesh; private r = new Rng(5); private last = -99; private eggs: { o: THREE.Group; half: THREE.Object3D[]; p: THREE.Vector3; a: number }[] = []; private gate = new Gate(); private cues: Cue[] = []; private ci = 0; private at0 = new THREE.Vector3(); private pull = 0; private boulder: THREE.Mesh; private stand: THREE.Vector3[] = []; private lead = 0;
  constructor(private a: App, private cast: Cast, private thief: Thief, private balls: Snowballs, private cards: Cards) {
    // the ribbon
    const K = 560, X = [-1, -0.86, -0.3, 0.3, 0.86, 1], Y = [0.16, 0, 0, 0, 0, 0.16], P: number[] = [], Q: number[] = [], I: number[] = [], f = this.f; for (let i = 0; i <= K; i++) { const s = -0.4 + ((WIND + 0.4) * i) / K, w = this.half(s); this.at(s, f); X.forEach((x, j) => { P.push(f.p.x + f.r.x * x * w + f.u.x * (Y[j] * w * 0.5 - 0.06), f.p.y + f.r.y * x * w + f.u.y * (Y[j] * w * 0.5 - 0.06), f.p.z + f.r.z * x * w + f.u.z * (Y[j] * w * 0.5 - 0.06)); Q.push(x, s); if (i < K && j < X.length - 1) { const a2 = i * X.length + j, c = a2 + X.length; I.push(a2, c, a2 + 1, a2 + 1, c, c + 1); } }); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); rg.setIndex(I); const uni = { ...RU, ...this.u };
    const ribbon = new THREE.Mesh(rg, shader({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: uni, vertexShader: 'varying vec2 q; varying vec3 vP; void main(){ q = uv; vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: /* glsl */ `varying vec2 q; varying vec3 vP; uniform float uS, uEnd; uniform vec3 uA, uC; void main(){ float d = uS-q.y; if(d<0.) discard; float x = abs(q.x), w = fwidth(q.x); float edge = smoothstep(.84-w,.90,x), head = exp(-d*1.1), fresh = exp(-d*.16);
      float run = pow(fract(q.y*.5-uTime*.55),5.); vec3 lane = hue(q.y*.25); vec3 c = mix(lane*(.14+.30*run+.9*head*(1.-x*.5)),lane*(1.05+1.2*fresh+.5*uBeat),edge); c += vec3(1.,.95,.82)*head*head*.9; float a = clamp(mix(.34+.45*head+.2*run,1.,edge),0.,1.)*smoothstep(0.,.25,d)*uEnd; gl_FragColor = vec4(mix(c,applyFog(c,vP,cameraPosition),.4),a); }` }));
    ribbon.frustumCulled = false; ribbon.renderOrder = 3; this.group.add(ribbon);
    // a lamp on the outer edge every half beat, lit as they pass
    const n = WIND * 4, lg = new THREE.IcosahedronGeometry(0.17, 2), at = new Float32Array(n), o = new THREE.Object3D(); this.lamps = new THREE.InstancedMesh(lg, shader({ uniforms: uni, vertexShader: 'attribute float aS; uniform float uS; varying float vD, vH; varying vec3 vN2; void main(){ vD = uS-aS; vH = aS; vN2 = normal; float k = smoothstep(0.,.3,vD)*(1.+1.1*exp(-vD*1.6)); gl_Position = k<.01?vec4(3.):projectionMatrix*viewMatrix*instanceMatrix*vec4(position*k,1.); }', fragmentShader: 'varying float vD, vH; varying vec3 vN2; void main(){ gl_FragColor = vec4(mix(hue(vH*.25),vec3(1.,.93,.78),.35)*(1.1+2.*exp(-vD*1.2)+.5*uBeat)*(.8+.2*vN2.y),1.); }' }), n);
    for (let i = 0; i < n; i++) { const s = (i + 0.5) / 4; this.at(s, f); at[i] = s; o.position.copy(f.p).addScaledVector(f.r, this.half(s) * 1.12).addScaledVector(f.u, 0.12); o.scale.setScalar(this.size(s) * 0.8); o.updateMatrix(); this.lamps.setMatrixAt(i, o.matrix); } lg.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 1)); this.lamps.frustumCulled = false; this.group.add(this.lamps);
    // five baubles with somebody asleep inside
    const mat = soloMat(); mat.side = THREE.DoubleSide; const half = (c: number, top: boolean) => { const t = new Toy().of(M.stripe, 2.2).add(new THREE.SphereGeometry(1, 26, 10, 0, TAU, top ? 0 : Math.PI / 2, Math.PI / 2), c).of(M.metal).ring(0xffc23a, 1.0, 0.07, [0, 0, 0], [Math.PI / 2, 0, 0]); if (top) t.cyl(0xffc23a, 0.2, 0.24, 0.24, [0, 1.06, 0]).ring(0xffc23a, 0.14, 0.04, [0, 1.28, 0]); else t.face(-0.3, 0.92, 0.8, 'sleep'); const m = new THREE.Mesh(t.build(), mat); m.frustumCulled = false; return m; };
    [[-0.62, 35.2, 0xf0263c], [0.58, 34.6, 0x2f7bff], [-0.02, 31.4, 0xffb01f], [-0.78, 28.6, 0x1fae62], [0.72, 28.0, 0x9a4cff]].forEach(([a2, y, c]) => { const g = new THREE.Group(), H = [half(c, true), half(c, false)], rr = treeRadius(y) + 1.0; g.add(...H); g.scale.setScalar(1.75); const p = new THREE.Vector3(Math.sin(a2) * rr, y, Math.cos(a2) * rr); g.position.copy(p); this.eggs.push({ o: g, half: H, p, a: a2 }); this.group.add(g); this.stand.push(p.clone().add(new THREE.Vector3(Math.sin(a2), 0, Math.cos(a2)).multiplyScalar(3.6)).add(new THREE.Vector3(0, 3.4, 0))); });
    { const t = new Toy().of(M.sugar).ball(0xf4f8ff, 1, [0, 0, 0]); for (let i = 0; i < 16; i++) { const z = 1 - (i + 0.5) / 8, q = Math.sqrt(1 - z * z), an = i * 2.4; t.ball(0xe6efff, 0.34, [Math.cos(an) * q * 0.82, z * 0.82, Math.sin(an) * q * 0.82]); } this.boulder = new THREE.Mesh(t.build(), soloMat()); this.boulder.frustumCulled = false; this.boulder.visible = false; this.group.add(this.boulder); }
    this.group.add(this.gate.group); this.group.visible = false;
  }
  /** They grow as they come down, so that they are as easy to see in the last wide loop as in the first small one. */
  private size(s: number) { return lerp(0.95, 2.5, smooth(0, WIND, s)); }
  private half(s: number) { return this.size(s) * 1.05; }
  private pos(s: number, o: THREE.Vector3) { const u = clamp(s / WIND, -0.02, 1), y = 40.4 - 34.6 * Math.pow(Math.max(0, u), 0.93) + 2.4 * smooth(WIND - 1.3, WIND, s) ** 2, r = treeRadius(Math.min(TREE.top, y)) + 2.2 + 7.4 * u, a = A0 + (s * Math.PI) / 2; return o.set(Math.sin(a) * r, y, Math.cos(a) * r); }
  private at(s: number, o: Frame) { this.pos(s, o.p); this.pos(s + 0.02, V1); this.pos(s - 0.02, V2); o.t.subVectors(V1, V2).normalize(); V1.set(-o.p.x, 0, -o.p.z).normalize(); o.u.set(0, 1, 0).addScaledVector(V1, 0.26); o.r.crossVectors(o.t, o.u).normalize(); o.u.crossVectors(o.r, o.t).normalize(); return o; }

  start() {
    const a = this.a, S = a.sound, puff = (p: THREE.Vector3, n: number, v: number, c: [number, number, number]) => a.magic.puff(p, n, v, c, 1.2, 2.4); this.group.visible = true; this.last = -99; this.lead = a.rush.rider.which; this.boulder.visible = false; this.cast.lead(this.lead); this.cast.show(false); this.u.uS.value = -1; this.r = new Rng(5); this.pull = 0; this.thief.group.visible = true; this.thief.santa(false); this.thief.hit = 0; this.ci = 0;
    this.cues = [[-39.5, () => S.play('tap', 0.4, 0.8)], [-37.5, () => S.play('boing', 0.4, 1.2)], [-35, () => this.tug()], [-34, () => this.tug()], [-33, () => this.tug()], [-32, () => { a.punch(9); S.play('pop', 0.8, 0.8); puff(V1.set(0, 44.6, 1), 240, 16, [1.8, 1.3, 0.6]); a.spec.halo(V1.set(0, 44, 0), '#ffd36b', 60); }], [CARD[0], () => { S.play('shutter', 0.6); a.punch(5); }], [-30.7, () => S.play('giggle', 0.5)], [-29.8, () => S.play('bells', 0.45, 1.3)], ...POPS.map((b, i): Cue => [b, () => { S.play('pop', 0.55, 1 + i * 0.12); S.play('boing', 0.22, 1 + i * 0.1); puff(this.eggs[i].p, 130, 12, ([[1.8, 0.4, 0.5], [0.4, 0.8, 1.9], [1.9, 1.3, 0.4], [0.4, 1.7, 0.7], [1.2, 0.5, 1.9]] as [number, number, number][])[i]); this.cast.at(i).show(true); a.punch(6); }]), [-CHASE, () => { a.punch(12); S.play('impact', 0.45); a.spec.halo(V1.set(0, 40, 0), '#ffd36b', 80); }], [-CHASE + ROLL[0], () => S.play('boing', 0.4, 0.7)], [-CHASE + ROLL[1], () => { const q = this.boulder.position; S.play('bump', 0.7); S.play('splash', 0.45); puff(q, 260, 14, [1.5, 1.6, 1.9]); this.cards.pop(q.clone().add(V2.set(0, 2, 3)), 1, 8); a.punch(6); }], ...[1, 2, 3, 4].map((i): Cue => [-CHASE + TOTEM[0] + i * 0.35, () => S.play('pop', 0.4, 0.9 + i * 0.14)]), [-5.4, () => S.play('boing', 0.3, 0.9)], [-4.8, () => S.play('giggle', 0.6, 1.05)], [-4.6, () => { const c = a.cam, f0 = V1.set(2.2, -1.6, -4).applyMatrix4(c.matrixWorld).clone(); this.balls.throw(f0, () => this.at0, (q) => { this.splat(q, true, 2); }, 0.24, 0.6, 0.5); }], [-3.6, () => { S.play('fever', 0.35); a.spec.halo(DOOR, '#ffd36b', 40); }], [-2.5, () => S.play('slide', 0.4, 1.2)]];
  }
  private tug() { this.pull = 1; this.a.sound.play('boing', 0.3, 0.8); this.a.magic.puff(V1.set(0, 43, 1.5), 40, 6, [1.4, 1.5, 1.8], 1, 2); }
  stop() { if (!this.group.visible) return; this.group.visible = false; this.thief.group.visible = false; this.balls.clear(); this.cast.show(false); U.uWake.value = -1; U.uShake.value = 0; this.cards.clear(); }
  /** Where a thrown snowball would find him; null while he is behind the tree or out of reach. */
  target(b: number) { return b > -CHASE && b < -2.6 ? this.at0 : null; }

  /** `b` runs from -40 to 0. */
  update(dt: number, b: number) {
    const a = this.a, s0 = b + CHASE, f = this.f, soft = a.rush.soft; while (this.ci < this.cues.length && this.cues[this.ci][0] <= b) this.cues[this.ci++][1](); this.u.uS.value = Math.min(WIND, s0 + 2.4); this.pull *= Math.exp(-dt * 5); U.uShake.value = this.pull * 0.8;
    this.crook(dt, b, s0);
    // the baubles wake up, one to a beat
    this.eggs.forEach((e, i) => { const d = b - POPS[i], sh = smooth(-29.9, -29.6, b) * (d < 0 ? 1 : 0); e.o.visible = b > CARD[1] && (b < POPS[0] || b >= -CHASE ? d < 0 : d < 0.28 && d > -1); e.o.scale.setScalar(1.75 * smooth(CARD[1] - 0.6, CARD[1], b) * (1 + 0.16 * sh * Math.abs(Math.sin(b * 12)) + 0.35 * smooth(-0.5, 0, d))); e.o.rotation.set(0, e.a, Math.sin(b * 19 + i) * 0.22 * sh); e.half.forEach((h, k) => { const q = Math.max(0, d), v = k ? -1 : 1; h.position.set(v * q * 2.2, v * q * 2.4 - q * q * 2.2, q * 3.2); h.rotation.set(q * 3 * v, 0, -v * q * 2.6); }); });
    for (let i = 0; i < 5; i++) {
      const c = this.cast.at(i), s = s0 - i * GAP, d = b - POPS[i]; if (d < 0 || (b < -CHASE && d >= 1 && i < 4)) { c.show(false); continue; } if (!c.group.visible) c.show(true); const tall = a.cam.aspect < 0.8;
      let k = this.size(clamp(s, 0, WIND)) * (tall ? 1.3 : 1); this.at(clamp(s, 0, WIND), f); let hop = 0, air = -1, arms: [number, number, number] | null = null; const p = this.g.p.copy(f.p), join = smooth(-0.9, 0.7, s); let r = f.r, u = f.u, t = f.t, panic = false;
      if (join < 1) { // out of the bauble with a somersault, and down onto the ribbon
        const e = this.eggs[i], q = clamp(d / 0.35), st = V1.copy(this.stand[i]); st.y += 3.2 * (q * (2 - q) - 1) + 0.45 * Math.abs(Math.sin(b * Math.PI)); void e; p.lerpVectors(st, f.p, join); p.y += Math.sin(join * Math.PI) * 3; k = lerp(1.7 * (0.55 + 0.45 * q) * (tall ? 1.15 : 1), k, join); r = R1.set(-1, 0, 0).lerp(f.r, join).normalize(); u = U1.set(0, 1, 0).lerp(f.u, join).normalize(); t = T1.crossVectors(u, r).normalize(); r = R1.crossVectors(t, u).normalize(); air = d < 0.5 ? clamp(d / 0.5) : -1; arms = [[1, 1, 0.3], [1, 0, -0.5], [0, 1, 0.5], [1, 1, -0.4], [0, 0, 0.6]][(i + this.lead) % 5] as [number, number, number]; }
      else if (s > WIND) { const e = clamp((s - WIND) / 0.95), end = V1.copy(f.p); p.lerpVectors(end, DOOR, e * e * (3 - 2 * e)); p.y += Math.sin(e * Math.PI) * 7; k *= 1 - 0.85 * smooth(0.72, 1, e); air = e; if (e >= 1) { c.show(false); continue; } }
      else if (s0 > TOTEM[0] - 0.7 && s0 < TOTEM[1] + 1.1) { // five high on one board, and wobbling
        const w = smooth(TOTEM[0] - 0.2 + i * 0.3, TOTEM[0] + 0.5 + i * 0.3, s0) * (1 - smooth(TOTEM[1], TOTEM[1] + 0.8, s0)), h = s0 - Math.floor(s0); this.at(lerp(s, Math.min(s0 - 0.4, WIND), w), f); k *= lerp(1, 0.6, w); p.copy(f.p); r = f.r; u = f.u; t = f.t; const tall5 = i * 1.95 * k * w; hop = tall5 + 0.10 * k * 4 * h * (1 - h) * (1 + i * 0.5) + Math.sin(w * Math.PI) * 2.2; p.addScaledVector(r, Math.sin(b * Math.PI * 0.5 - i * 0.5) * 0.17 * i * k * w); arms = [i === 4 ? 1 : 0.0 + (Math.floor(b) + i) % 2, i === 4 ? 1 : (Math.floor(b) + i + 1) % 2, 0]; panic = w > 0.5; }
      else { const q = (s - 1) / 4, z = q - Math.floor(q), w = z < 0.5 ? z : z - 1; if (s > 2 && Math.abs(w) < 0.125) { air = (w + 0.125) / 0.25; hop = 4 * air * (1 - air) * 1.25 * k; } else { const h = s0 - Math.floor(s0); hop = 0.16 * k * 4 * h * (1 - h); } if (s0 > ROLL[0] && s0 < ROLL[1] - 0.5) { arms = [1, 1, Math.sin(b * 12 + i) * 0.8]; hop += 0.3 * k * Math.abs(Math.sin(b * Math.PI * 2 + i)); panic = true; } } // a jump turn each time round, right in front
      p.addScaledVector(u, hop); c.pose(dt, { p, ground: s > WIND || join < 1 ? V2.copy(p).setY(-50) : f.p, r, u, t, steer: join < 1 ? 0 : -0.35, air, trick: join >= 1 && (s <= WIND || i % 2 === 0), beat: s0 + CHASE, hurt: panic && s0 < ROLL[1] ? 0.4 : 0, cheer: join < 1 ? 1 : 0, h: hop, size: k, flip: true, arms }); if (s > 0 && this.r.chance(dt * 26)) a.magic.puff(V1.copy(p).addScaledVector(f.t, -0.6 * k), 2, 2.4, [1.7, 1.35, 0.8], 0.6, 1.5);
      if (s > 1 && s < WIND - 2 && i === Math.floor(s0) % 5 && (s0 < ROLL[0] || (s0 > TOTEM[0] + 1 && s0 < 16.5)) && Math.floor(s0 * 2) !== Math.floor((s0 - dt * 2.27) * 2) && Math.floor(s0 * 2) % 2) this.balls.throw(p.clone().addScaledVector(u, k), () => this.at0, (q) => this.splat(q, true, Math.floor(s0) % 2 ? 0 : 1), 0.5, 2.5, 0.3 * k);
    }
    { // whatever he kicked loose up there is coming down after them
      const q = smooth(ROLL[0], ROLL[1], s0), on = s0 > ROLL[0] && s0 < ROLL[1], R = lerp(0.5, 2.7, q), o = this.boulder; o.visible = on; if (on) { this.at(clamp(s0 - 4 * GAP - lerp(2.4, 0.95, q), 0, WIND), f); o.position.copy(f.p).addScaledVector(f.u, R * 0.92 + 0.3 * Math.abs(Math.sin(b * Math.PI * 2))); o.scale.setScalar(R); o.quaternion.setFromAxisAngle(f.r, -s0 * 4.5); if (this.r.chance(dt * 40)) a.magic.puff(V1.copy(o.position).addScaledVector(f.u, -R), 4, 5, [1.4, 1.5, 1.8], 0.7, 2.6); } }
    // cards and lettering
    const C = this.cards, tall = a.cam.aspect < 0.8; C.noBack(); C.noText(); if (b >= CARD[0] && b < CARD[1]) { C.back(V1.set(0, 43.5, 1.2), V2.set(0, 0, 1), -1, 46); C.text('wanted', tall ? 0 : -0.52, tall ? -0.56 : -0.5, tall ? 0.8 : 0.42, (b - CARD[0]) / 0.4); }
    else { const i = POPS.filter((t) => t <= b).length - 1; if (i >= 0 && b < -CHASE) { const n = this.look(i, V2), st = this.stand[i]; C.back(V1.copy(st).addScaledVector(n, -1.9).setY(st.y + 1), n, (i + this.lead) % 5, 44); C.text('n' + ((i + this.lead) % 5), tall ? 0 : i % 2 ? -0.46 : 0.46, tall ? -0.5 : -0.52, tall ? 0.86 : 0.46, (b - POPS[i]) / 0.3); } else if (b >= -CHASE && b < -20.2) C.text('title', 0, tall ? 0.55 : 0.5, tall ? 0.9 : 0.56, (s0 + 0.02) / 0.35, smooth(-20.9, -20.2, b)); }
    // the lights go out in fits and starts, then wake behind the chase, from the star down; then the town
    this.at(clamp(s0, 0, WIND), f); const h = clamp((f.p.y - 2.5) / 40), w = smooth(0, WIND, s0), step = Math.floor((b + 31.5) * 2), out = b < -31.5 ? 1 : [0.7, 0.95, 0.5, 0.75, 0.32, 0.5, 0.2][step] ?? 0.16; U.uWake.value = b < -29 ? -1 : s0 > WIND ? -0.2 : lerp(1.05, h, smooth(-0.5, 0.5, s0)); if (s0 < 0) { a.mix.pow = out; a.mix.vill = lerp(0.3, 1, out); a.mix.win = lerp(0.12, 1, out); } else { a.mix.pow = 0.22 + 0.88 * w + (soft ? 0 : 0.12 * U.uBeat.value); a.mix.vill = 0.3 + 0.7 * smooth(8, 18, s0); a.mix.win = 0.12 + 0.88 * smooth(6, 16, s0); } a.mix.star = b < -32 ? 1.5 + 0.4 * U.uBeat.value + this.pull : 0; a.mix.expo = 1.08;
    const G = this.gate.group; G.visible = b > -3.7; if (G.visible) { G.position.copy(DOOR); const k = smooth(-3.7, -2.9, b); G.scale.setScalar(0.02 + 0.62 * k * (1 + 0.06 * U.uBeat.value) + 0.5 * smooth(-1.8, -0.8, b)); G.rotation.set(0, 0, (1 - k) * 2.5 + b * 0.12); this.gate.tint(PLACES[0].col, 0.94); }
    const bar = Math.floor(s0 / 4); if (bar !== this.last && s0 >= 0) { this.last = bar; const pal = U.uPal.value; a.spec.wave(0, 0, pal[bar % 2], 0.9 + 0.3 * bar, 34 + 8 * bar); if (bar > 0) for (const x of [-1, 1]) a.fw.burst((['peony', 'heart', 'willow', 'ring', 'chrysanthemum'] as const)[(bar - 1) % 5], new THREE.Vector3(x * (34 + bar * 7), 44 + bar * 5, -58), 0.75 + 0.06 * bar, (['gold', 'rose', 'champagne', 'ice', 'gold'] as const)[(bar - 1) % 5], 'white'); if (bar === 5) a.sound.play('impact', 0.3); }
  }
  splat(p: THREE.Vector3, hard = true, word = 0) { const c = this.a.cam.position, d = c.distanceTo(p); this.cards.pop(V1.copy(p).addScaledVector(V2.set(p.x > 0 ? 1 : -1, 0.9, 0), d * 0.07), word, d * 0.13); this.a.sound.play('splat', 0.45); this.a.magic.puff(p, 60, 9, [1.5, 1.6, 1.9], 0.8, 2.6); if (hard) this.thief.bonk(); }

  /** One small burglar, from first peep to getaway. */
  private crook(dt: number, b: number, s0: number) {
    const T = this.thief, G = T.group, A: Act = {}, tall = this.a.cam.aspect < 0.8, X = tall ? 2.3 : 3.3; let sz = 1.5, x = 0, y = 41.2, z = 2.0, yaw = 0, roll = 0; const hop = (t: number, l = 0.5) => { const k = clamp((b - t) / l); return 4 * k * (1 - k); };
    if (b < -38.4) { const k = smooth(-39.6, -39.1, b) - smooth(-38.7, -38.4, b); x = lerp(0.4, X, k); y = 42.4; z = -0.9; roll = -0.45 * k; A.x = b > -39 ? -0.9 : 0.6; A.wow = 0.3; A.tail = 0; } // round one side
    else if (b < -37.5) { const k = smooth(-38.3, -37.9, b); x = lerp(-0.4, -X, k); y = 42.4; z = -0.9; roll = 0.45 * k; A.x = 0.9; A.y = -0.4; } // round the other
    else if (b < -36.1) { y = 46.2 + hop(-37.5) * 1.5; z = 0.6; A.x = b < -37 ? -1 : b < -36.6 ? 1 : 0; A.smug = b > -36.6 ? 1 : 0; A.r = b > -36.6 ? 0.55 : 0.15; A.crouch = 0.4; } // on top: left, right, and one look at you
    else if (b < -32) { const j = smooth(-36.1, -35.6, b); y = lerp(46.2, 40.6, j) + Math.sin(j * Math.PI) * 1.6 - this.pull * 0.9; z = lerp(0.6, 2.1, j); A.l = A.r = 1; A.kick = this.pull > 0.15 ? 1 : 0; A.y = 1; A.ears = this.pull; A.wow = this.pull > 0.4 ? 1 : 0; roll = this.pull * 0.25 * Math.sin(b * 25); A.crouch = this.pull * 0.8; } // three tugs
    else if (b < -24.4) { const k = b + 32, card = b >= CARD[0] && b < CARD[1], up = clamp(k / 1.4); y = 41.4 + Math.sin(up * Math.PI) * 3.6; z = 3.2 + 1.4 * up; A.l = A.r = 1; A.star = lerp(2.0, 1.0, smooth(0.6, 2.2, k)); A.kick = up < 1 ? 1 : 0; A.wow = up < 0.8 ? 1 : 0; A.smug = k > 1.2 && k < 2.8 ? 1 : 0; A.tilt = k > 1.2 && k < 3 ? 0.6 * Math.sin(b * 6.28) : 0; if (card) { A.smug = 1; A.wow = 0; A.kick = 0; A.star = 1.05; A.tilt = -0.35; A.x = 0; y = 41.4; z = 4.4; } const fl = smooth(-29.9, -29.2, b); A.rocket = b > -29.9 ? 0.5 + 0.5 * fl : 0; x = fl * (tall ? 2.6 : 9); y += fl * -2.6 + 0.5 * Math.sin(b * 2) * fl; z += fl * 5; if (b > POPS[0]) { G.visible = b < POPS[0] || b >= -CHASE; const n = POPS.filter((t) => t <= b).length, e = this.eggs[Math.max(0, Math.min(4, n - 1))].p; A.x = clamp((e.x - x) / 12, -1, 1); A.y = -0.6; A.wow = 1; A.ears = 0.8; A.smug = 0; yaw = -0.4 * fl; } }
    else {
      if (b < -2) G.visible = b >= -CHASE; const s = s0 + 2.3 + 0.35 * Math.sin(s0 * 0.8), k = smooth(-24.4, -23.2, b); sz = this.size(clamp(s, 0, WIND)) * (tall ? 1.2 : 1); A.rocket = 1; A.star = 0.85; A.r = 1; A.l = 0.3;
      if (s < WIND) { this.at(clamp(s, 0, WIND), F1); const p = F1.p.clone().addScaledVector(F1.u, 0.5 * sz + 0.35 * Math.sin(b * 3)); const m = new THREE.Matrix4().makeBasis(F1.r.clone().negate(), F1.u, F1.t); G.quaternion.setFromRotationMatrix(m); if (k < 1) p.lerp(V1.set(tall ? 2.6 : 9, 38.8, 9.5), 1 - k); G.position.copy(p); A.x = -0.9; A.smug = (s0 % 4) > 2 ? 0.8 : 0; if (this.r.chance(dt * 40)) this.a.magic.puff(V1.copy(p).addScaledVector(F1.t, -1.6 * sz).addScaledVector(F1.u, sz), 3, 2.5, [1.9, 1.4, 0.5], 0.9, 2.2); G.scale.setScalar(sz); T.act(dt, b, A); this.at0.copy(p).addScaledVector(F1.u, 1.5 * sz); return; }
      // off the end of the ribbon and straight up to your nose
      const q = clamp((s0 - 17.4) / 1.3), dv = clamp((b + 2.7) / 0.8), e = q * q * (3 - 2 * q); this.pos(WIND, V1); x = lerp(V1.x, HOLD.x, e); y = lerp(V1.y, HOLD.y, e) + Math.sin(e * Math.PI) * 4 + 0.35 * Math.sin(b * 2.5); z = lerp(V1.z, HOLD.z, e); sz = lerp(sz, tall ? 1.35 : 1.75, e); yaw = (1 - e) * 1.6; A.tongue = b > -5.3 && b < -3.8 ? 1 : 0; A.smug = b > -5.3 && b < -3.8 ? 0.7 : 0; A.tilt = 0.5 * Math.sin(b * 6.28); A.l = b > -5.3 && b < -3.8 ? 0.6 + 0.2 * Math.sin(b * 25) : 0.3; if (b > -3.8) { A.wow = 1; A.x = 0.2; } if (dv > 0) { const v = dv * dv; x = lerp(x, DOOR.x, v); y = lerp(y, DOOR.y, v) + Math.sin(dv * Math.PI) * 2.5; z = lerp(z, DOOR.z, v); sz *= 1 - 0.95 * v; yaw += dv * 6; G.visible = dv < 1; }
    }
    G.position.set(x, y, z); G.rotation.set(0, yaw, roll); G.scale.setScalar(sz); T.act(dt, b, A); this.at0.set(x, y + 1.6 * sz, z + 0.3);
  }
  /** From where a bauble's tenant is best seen: a little towards the middle, so nobody stands in profile. */
  private look(i: number, o: THREE.Vector3) { const q = this.eggs[i].a * 0.45; return o.set(Math.sin(q), 0, Math.cos(q)); }
  view(b: number, o: View) {
    const s = b + CHASE, tall = this.a.cam.aspect < 0.8, t = tall ? 1.3 : 1, X = tall ? 1.1 : 1.8; o.fov = tall ? 50 : 46; this.a.dir.up = null; const set = (x: number, y: number, z: number, lx: number, ly: number, lz: number) => { o.p.set(x, y, z); o.l.set(lx, ly, lz); };
    if (b < -38.55) { const k = smooth(-41, -38.6, b); set(X, 45.2, lerp(12, 10.4, k) * t, X, 44.5, 0); } // a peep on one side
    else if (b < -37.55) set(-X, 45.2, 10.4 * t, -X, 44.5, 0); // and on the other
    else if (b < -36.1) set(0, 48.2, lerp(12.5, 11.2, smooth(-37.5, -36.1, b)) * t, 0, 47.6, 0); // on top of it, looking at you
    else if (b < -32) { const n = b < -35 ? 0 : b < -34 ? 1 : b < -33 ? 2 : 3; set(0, 42.2 - 0.3 * n, ([13, 11.6, 10.3, 9.1][n] - 0.3 * ((b + 40) % 1)) * t, 0, 43.4 - 0.2 * n, 1); } // three tugs, each one closer
    else if (b < CARD[0]) { const k = smooth(-32, -31, b); set(0, 45.5, lerp(17, 20, k) * t, 0, 45.4, 0); } // off it comes
    else if (b < CARD[1]) set(tall ? 0 : -1.4, 43.6, lerp(14.4, 13.8, (b - CARD[0]) / 1.1) * t, tall ? 0 : -1.4, tall ? 43.2 : 43.7, 4); // wanted
    else if (b < POPS[0]) set(0, 35, 31 * t, 0, 33.6, 0); // something is moving in the baubles
    else if (b < -CHASE) { const i = Math.min(4, Math.floor(b - POPS[0])), q = b - POPS[i], n = this.look(i, V1), st = this.stand[i], d = lerp(11.2, 10.2, q) * (tall ? 1.12 : 1), sx = tall ? 0 : (i % 2 ? -1.5 : 1.5); o.l.copy(st).add(V2.set(n.z * sx, 1.7, -n.x * sx)); o.p.copy(o.l).addScaledVector(n, d); o.p.y += 0.25; } // five posters, one to a beat
    else { // down with them: beside the leaders, then back for the whole picture
      const k = smooth(17.2, 20.6, s), wide = 1 - smooth(1.2, 3.6, s), q = clamp(s + 0.4, 0, WIND); this.pos(q, V1); const st = smooth(TOTEM[0], TOTEM[0] + 1.6, s) * (1 - smooth(TOTEM[1], TOTEM[1] + 1, s)), R = Math.hypot(V1.x, V1.z) + 3 * st, y = V1.y + 0.9 + 3.2 * st; o.p.set(0, lerp(y + 2.6 + 3 * wide, 15, k), lerp(R * (tall ? 1.15 : 1) + (18 + 13 * wide) * (tall ? 1.45 : 1), 55 * (tall ? 1.55 : 1), k)); o.l.set(0, lerp(y - 0.4 - 1.6 * wide, 17.6, k), 0); const z = smooth(-2.0, -0.7, b); if (z > 0) { o.p.lerp(V1.set(0, 16.6, 31), z * z); o.l.lerp(V2.set(0, 17, 12), z); }
    }
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), R1 = new THREE.Vector3(), U1 = new THREE.Vector3(), T1 = new THREE.Vector3(), F1 = frame();
