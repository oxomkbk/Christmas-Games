import * as THREE from 'three';
import { shader, U } from '../core/shared';
import { Rng, TAU } from '../core/rng';
import { softDot } from '../textures/procedural';
import { PX } from '../world/Sky';

export type Shell = 'willow' | 'chrysanthemum' | 'cascade' | 'peony' | 'heart' | 'snowflake' | 'star' | 'multi' | 'ring' | 'glitter' | 'palm';
const N = 26000, TR = 10, G = 9.8;
const C = { gold: [1, 0.62, 0.2], champagne: [1, 0.82, 0.55], red: [1, 0.09, 0.06], rose: [1, 0.3, 0.42], white: [1, 0.95, 0.88], ice: [0.5, 0.78, 1], green: [0.2, 1, 0.45], violet: [0.68, 0.4, 1] } as const;
export type Tone = keyof typeof C;

/**
 * Shells follow the closed-form solution of motion under gravity and linear drag, evaluated on the GPU.
 * Each spark is drawn ten times along its own past, which gives true curved trails without any history buffer.
 */
export class Fireworks {
  group = new THREE.Group(); private a: THREE.InstancedBufferAttribute[] = []; private i = 0; private q: { t: number; f: () => void }[] = []; private r = new Rng(909); private fl = 0; private flash = [0, 1, 2, 3].map(() => ({ c: new THREE.Color(), e: 0, k: 2 })); time = 0; onBurst?: (p: THREE.Vector3, size: number, type: Shell) => void; onLaunch?: (p: THREE.Vector3) => void; auto = 0; private autoT = 0; camPos = new THREE.Vector3(0, 10, 100); density = 1; private dirty = false; private lo = 1e9; private hi = -1; private sparks: THREE.Points; private lastAt = -99; private smoke: THREE.Points; private si = 0; private sA: THREE.BufferAttribute[] = [];
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), k = new Float32Array(TR); for (let i = 0; i < TR; i++) k[i] = i; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 3), 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    for (const n of ['aP', 'aV', 'aC', 'aD']) { const at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); this.a.push(at); } for (let i = 0; i < N; i++) this.a[0].setW(i, -999); g.instanceCount = N;
    const m = new THREE.Points(g, shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: PX },
      vertexShader: /* glsl */ `attribute float aK; attribute vec4 aP, aV, aC, aD; varying vec3 vC; uniform float uPx;
        void main(){ float age = uTime-aP.w; float t = age-aK*aD.z/${(TR - 1).toFixed(1)}; if(age<0.||age>aV.w||t<0.){ gl_Position = vec4(3.,3.,3.,1.); gl_PointSize = 0.; return; }
          float k = aC.w; float A = (1.-exp(-k*t))/k; vec3 p = aP.xyz+aV.xyz*A-vec3(0.,aD.y*${G.toFixed(1)}*(t-A)/k,0.); p.x += uWind*t*t*.12;
          float u = age/aV.w, q = aK/${TR.toFixed(1)}; float fl = aD.w; float s = hash11(aP.w*13.+float(gl_InstanceID)*.37);
          float b = pow(1.-u*u,1.25)*(1.-q)*(1.-q*.5); b *= 1.+.7*exp(-age*8.); 
          float tw = pow(.5+.5*sin(uTime*(22.+s*30.)+s*90.+aK*2.7),2.); b *= mix(1.,tw*1.9*(.35+u),fl*smoothstep(.12,.45,u));
          vec3 c = mix(aC.rgb,vec3(1.,.90,.74),.30*exp(-age*7.)); c = pow(c,vec3(1.35)); c = mix(c,c*vec3(1.,.62,.30),q*.6+u*.2); vC = c*b*4.4;
          vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; float sz = aD.x*1.6*(1.-q*.55)*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.); float mn = 1.5*uPx; vC *= min(1.,sz/mn+.15); gl_PointSize = clamp(sz,mn,26.*uPx); vec3 f = applyFog(vec3(0.),p,cameraPosition); vC *= exp(-length(p-cameraPosition)*uFogDen*.35); }`,
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord*2.-1.); if(d>1.) discard; gl_FragColor = vec4(vC*(exp(-d*d*6.)*1.25+.12*(1.-d)),1.); }',
    })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'fireworks'; m.visible = false; this.sparks = m; this.group.add(m);
    const S = 220, sg = new THREE.BufferGeometry(); for (const n of ['position', 'aA', 'aB']) { const at = new THREE.BufferAttribute(new Float32Array(S * (n === 'position' ? 3 : 4)), n === 'position' ? 3 : 4); sg.setAttribute(n, at); this.sA.push(at); } for (let i = 0; i < S; i++) this.sA[1].setX(i, -999);
    this.smoke = new THREE.Points(sg, shader({ transparent: true, depthWrite: false, uniforms: { tDot: { value: softDot() }, uPx: PX }, vertexShader: `attribute vec4 aA, aB; varying vec4 vC; varying float vR; uniform float uPx; void main(){ float t = (uTime-aA.x)/aA.y; if(t<0.||t>1.){ gl_Position = vec4(3.); gl_PointSize = 0.; return; } vec3 p = position+aB.xyz*(1.-exp(-t*5.))+vec3(uWind*5.+2.,-1.4,0.)*t*aA.y*.6; vR = aB.w; vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = min(aA.z*(.5+1.4*sqrt(t))*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.),420.*uPx); vec3 l = uFogCol*.9+uMoonCol*.07; for(int i=0;i<4;i++){ vec3 d = uFlashPos[i]-p; l += uFlashCol[i]*.15/(1.+dot(d,d)*.0011); } vC = vec4(l,smoothstep(0.,.10,t)*pow(1.-t,1.4)*.17); }`, fragmentShader: 'varying vec4 vC; varying float vR; uniform sampler2D tDot; void main(){ float c = cos(vR), s = sin(vR); vec2 q = mat2(c,-s,s,c)*(gl_PointCoord-.5); float dt = texture2D(tDot,gl_PointCoord).r; float a = dt*dt*smoothstep(.34,.86,texture2D(uNoise,q*.62+vR).r*.7+texture2D(uNoise,q*1.7+vR).g*.3)*2.2*vC.a; if(a<.004) discard; gl_FragColor = vec4(vC.rgb,a); }' })); this.smoke.frustumCulled = false; this.smoke.renderOrder = 5; this.smoke.name = 'fw-smoke'; this.group.add(this.smoke);
  }
  private put(p: THREE.Vector3, v: THREE.Vector3, life: number, c: readonly number[], drag: number, size: number, grav: number, trail: number, flick: number, birth = this.time) { const i = this.i++ % N, a = this.a; a[0].setXYZW(i, p.x, p.y, p.z, birth); a[1].setXYZW(i, v.x, v.y, v.z, life); a[2].setXYZW(i, c[0], c[1], c[2], drag); a[3].setXYZW(i, size, grav, trail, flick); this.dirty = true; this.lastAt = Math.max(this.lastAt, birth + life); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); }
  private at(p: THREE.Vector3, v: THREE.Vector3, t: number, k: number, g: number) { const A = (1 - Math.exp(-k * t)) / k; return p.clone().addScaledVector(v, A).add(new THREE.Vector3(0, (-g * G * (t - A)) / k, 0)); }
  private light(p: THREE.Vector3, c: readonly number[], e: number, k: number) { const i = this.fl++ % 4; U.uFlashPos.value[i].copy(p); this.flash[i].c.setRGB(c[0], c[1], c[2]); this.flash[i].e = e; this.flash[i].k = k; }
  private puff(p: THREE.Vector3, size: number) { const r = this.r; for (let j = 0; j < 7; j++) { const i = this.si++ % 220; this.sA[0].setXYZ(i, p.x, p.y, p.z); this.sA[1].setXYZW(i, this.time + 0.05, r.range(5, 8.5), size * r.range(0.9, 1.6), 0); this.sA[2].setXYZW(i, r.gauss() * size * 0.7, r.gauss() * size * 0.6, r.gauss() * size * 0.6, r.next() * TAU); } this.sA.forEach((a) => (a.needsUpdate = true)); }
  after(s: number, f: () => void) { this.q.push({ t: this.time + s, f }); }

  /** Send a shell up; it bursts at `to`. */
  launch(type: Shell, to: THREE.Vector3, o: { size?: number; tone?: Tone; tone2?: Tone; rise?: number; from?: THREE.Vector3 } = {}) {
    const r = this.r, rise = o.rise ?? r.range(1.5, 2.0), from = o.from ?? new THREE.Vector3(to.x * 0.8 + r.range(-6, 6), 3, to.z), k = 0.5, A = (1 - Math.exp(-k * rise)) / k; const v = to.clone().sub(from).add(new THREE.Vector3(0, (G * (rise - A)) / k, 0)).divideScalar(A);
    for (let j = 0; j < 3; j++) this.put(from, v.clone().add(new THREE.Vector3(r.range(-0.4, 0.4), r.range(-0.6, 0), r.range(-0.4, 0.4))), rise * (1 - j * 0.03), C.champagne, k, 0.62 - j * 0.1, 1, 0.5, 0.5); this.onLaunch?.(from); this.after(rise, () => this.burst(type, to, o.size ?? 1, o.tone, o.tone2));
  }
  burst(type: Shell, p: THREE.Vector3, size = 1, tone?: Tone, tone2?: Tone) {
    const r = this.r, D = this.density, S = 60 * size, v = new THREE.Vector3(), sph = () => { const z = r.range(-1, 1), a = r.next() * TAU, q = Math.sqrt(1 - z * z); return v.set(Math.cos(a) * q, z, Math.sin(a) * q); }; const c1 = C[tone ?? 'gold'], c2 = C[tone2 ?? 'champagne'], n = (x: number) => Math.round(x * D * Math.sqrt(size));
    this.onBurst?.(p, size, type);
    if (type === 'willow') { for (let i = 0; i < n(330); i++) this.put(p, sph().multiplyScalar(S * 0.78 * r.range(0.72, 1.04)), r.range(4.2, 6.2), i % 7 ? C.gold : C.champagne, 0.85, 0.62, 0.5, 1.15, 0.85); this.light(p, C.gold, 2.4, 1.1); }
    else if (type === 'cascade') { for (let i = 0; i < n(250); i++) { sph(); v.y = Math.abs(v.y) * 0.7 + 0.15; this.put(p, v.multiplyScalar(S * 0.7 * r.range(0.6, 1)), r.range(4, 5.6), C.gold, 0.7, 0.6, 0.72, 1.4, 0.9); } this.light(p, C.gold, 2.2, 1); }
    else if (type === 'palm') { for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU, w = new THREE.Vector3(Math.cos(a), r.range(0.45, 0.85), Math.sin(a)).multiplyScalar(S * 0.72); for (let j = 0; j < n(11); j++) this.put(p, w.clone().multiplyScalar(r.range(0.82, 1.02)).add(new THREE.Vector3(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(0.7)), r.range(2.6, 3.8), c1, 0.8, 0.9, 0.62, 1.1, 0.5); } this.light(p, c1, 2.2, 1.3); }
    else if (type === 'heart' || type === 'star' || type === 'snowflake') {
      const f = this.camPos.clone().sub(p).setY(0).normalize(), rt = new THREE.Vector3(f.z, 0, -f.x), up = new THREE.Vector3(0, 1, 0), sh = (x: number, y: number, life: number, c: readonly number[], sz = 0.95) => this.put(p, new THREE.Vector3().addScaledVector(rt, x * S).addScaledVector(up, y * S).add(new THREE.Vector3(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(0.22)), life, c, 1.25, sz, 0.12, 0.28, 0.25), m = n(300);
      if (type === 'heart') for (let i = 0; i < m; i++) { const a = (i / m) * TAU, q = i % 4 === 3 ? 0.62 : 1; sh((16 * Math.sin(a) ** 3) / 16 * q, ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.1) * q, r.range(3.4, 4.2), i % 4 === 3 ? C.champagne : C[tone ?? 'red']); }
      if (type === 'star') for (let i = 0; i < m; i++) { const u = (i / m) * 10, e = Math.floor(u), w = u - e, P = (j: number) => { const a = (j / 10) * TAU, q = j % 2 ? 0.42 : 1.05; return [Math.sin(a) * q, Math.cos(a) * q]; }, A = P(e), B = P(e + 1), q = i % 5 === 4 ? 0.5 : 1; sh((A[0] + (B[0] - A[0]) * w) * q, (A[1] + (B[1] - A[1]) * w) * q, r.range(3.4, 4.2), i % 5 === 4 ? C.white : C[tone ?? 'gold']); }
      if (type === 'snowflake') for (let a = 0; a < 6; a++) { const ca = Math.cos((a * TAU) / 6 + Math.PI / 2), sa = Math.sin((a * TAU) / 6 + Math.PI / 2), pt = (u: number, w: number, c: readonly number[]) => sh(ca * u - sa * w, sa * u + ca * w, r.range(3.4, 4.2), c, 0.85); for (let i = 1; i <= 20; i++) pt((i / 20) * 1.05, 0, C.white); for (const [u, l] of [[0.42, 0.24], [0.7, 0.28], [0.9, 0.14]]) for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) pt(u + (i / 6) * l * 0.6, (s * i / 6) * l * 0.75, C.ice); }
      this.light(p, type === 'heart' ? C.rose : type === 'star' ? C.gold : C.ice, 2.2, 1.6);
    } else if (type === 'ring') { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.9, 0.9), 0, r.range(-0.9, 0.9))); for (let i = 0; i < n(170); i++) { const a = (i / n(170)) * TAU; this.put(p, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q).multiplyScalar(S * 1.1), r.range(2, 2.6), c1, 1.4, 0.9, 0.3, 0.3, 0.2); } for (let i = 0; i < n(110); i++) this.put(p, sph().multiplyScalar(S * 0.5), r.range(1.8, 2.5), c2, 1.5, 0.75, 0.3, 0.25, 0.4); this.light(p, c1, 1.8, 2); }
    else {
      const m = type === 'peony' ? n(380) : type === 'glitter' ? n(380) : n(420), tr = type === 'chrysanthemum' || type === 'multi' ? 0.62 : 0.22; for (let i = 0; i < m; i++) { const in2 = i % 4 === 0; this.put(p, sph().multiplyScalar(S * (in2 ? 0.55 : 1.05) * r.range(0.93, 1.03)), r.range(2.7, 4.0), in2 ? c2 : c1, 1.25, 0.86, 0.34, tr, type === 'glitter' ? 1 : 0.3); } this.light(p, c1, 2.3, 1.7);
      if (type === 'multi') for (let j = 0; j < 9; j++) { const w = sph().clone().multiplyScalar(S * 1.0); for (let e = 0; e < 3; e++) this.put(p, w, 1.35, C.white, 1.1, 1.0, 0.4, 0.5, 0.3); const e = this.at(p, w, 1.3, 1.1, 0.4); this.after(1.3 + r.range(0, 0.28), () => { for (let i = 0; i < n(46); i++) this.put(e, sph().multiplyScalar(S * 0.4 * r.range(0.8, 1.05)), r.range(1.2, 1.9), j % 2 ? C.gold : c2, 1.5, 0.7, 0.4, 0.3, 0.8); this.light(e, c2, 0.8, 3); this.onBurst?.(e, 0.25, 'glitter'); }); }
    }
    this.puff(p, 24 * size);
  }
  /** Ignite a drawing: every point of the visitor's own line becomes a spark. */
  shape(pts: THREE.Vector3[], tone?: Tone) {
    const r = this.r, c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length), tones: Tone[] = ['gold', 'rose', 'champagne', 'ice', 'violet', 'green', 'red'], n = pts.length, per = Math.max(3, Math.round((1100 * this.density) / n)); const size = Math.max(...pts.map((p) => p.distanceTo(c)), 6);
    pts.forEach((p, i) => { const col = C[tone ?? tones[Math.floor((i / n) * tones.length * 0.999)]]; for (let j = 0; j < 2; j++) this.put(p, new THREE.Vector3(this.r.gauss(), this.r.gauss(), this.r.gauss()).multiplyScalar(0.7), 1.3, col, 2, 0.7, 0.02, 0.02, 0.9); });
    this.after(0.45, () => pts.forEach((p, i) => { const col = C[tone ?? tones[Math.floor((i / n) * tones.length * 0.999)]], o = p.clone().sub(c); for (let j = 0; j < per; j++) { const v = o.clone().multiplyScalar(0.62 + r.range(-0.03, 0.03)).add(new THREE.Vector3(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(j % 4 === 0 ? 5 : 0.7)); this.put(p, v, r.range(3.2, 4.8), j % 6 ? col : C.white, 1.05, 0.62, 0.14, 0.45, 0.6); } }));
    this.light(c, C.gold, 2.6, 1.2); this.light(pts[0], C.rose, 1.6, 1.4); this.puff(c, size * 0.8); this.onBurst?.(c, 1.4, 'multi');
    for (let k = 0; k < 7; k++) this.after(1.5 + k * 0.13, () => { const p = pts[Math.floor((k / 7) * n)].clone().sub(c).multiplyScalar(1.6).add(c); this.burst('glitter', p, 0.42, tones[k % 7], 'white'); });
  }
  /** What a long press earns: three stages, every colour, and the ground lights up. */
  mega(p: THREE.Vector3, power: number) {
    const T: Tone[] = ['gold', 'rose', 'ice', 'violet', 'green', 'red']; this.burst('chrysanthemum', p, 1.2 + power * 1.1, 'gold', 'white'); this.after(0.18, () => this.burst('ring', p, 1.5 + power, 'ice', 'rose')); this.after(0.32, () => this.burst('ring', p, 1.8 + power, 'rose', 'gold'));
    const n = Math.round(5 + power * 7); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, R = 34 + 22 * power; this.after(0.62 + i * 0.07, () => this.burst(i % 3 ? 'peony' : 'multi', p.clone().add(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R * 0.62, this.r.range(-12, 12))), 0.55 + 0.25 * power, T[i % 6], 'white')); } this.after(1.7, () => this.burst('willow', p, 1.5 + power * 0.7));
  }
  /** A random, tasteful shell somewhere above the village. */
  random(size = 1) { const r = this.r, t = r.pick(['willow', 'chrysanthemum', 'peony', 'cascade', 'ring', 'glitter', 'palm', 'multi', 'heart', 'snowflake', 'star'] as const); const tone = r.pick(['gold', 'champagne', 'red', 'rose', 'ice', 'violet', 'green'] as const); this.launch(t, new THREE.Vector3(r.range(-105, 105), r.range(66, 108), r.range(-150, -70)), { size: size * r.range(0.8, 1.15), tone, tone2: r.pick(['champagne', 'white', 'gold'] as const) }); }
  clear() { this.q = []; this.auto = 0; }
  update(dt: number, t: number, cam: THREE.Camera) {
    this.time = t; this.camPos.copy(cam.position); if (this.auto > 0) { this.autoT -= dt; if (this.autoT < 0) { this.autoT = this.r.range(0.5, 1.6) / this.auto; this.random(0.95); } }
    for (let i = this.q.length - 1; i >= 0; i--) if (this.q[i].t <= t) { const f = this.q[i].f; this.q.splice(i, 1); f(); }
    this.sparks.visible = t < this.lastAt + 0.2; this.smoke.visible = t < this.lastAt + 6; if (this.dirty) { for (const a of this.a) { a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.dirty = false; this.lo = 1e9; this.hi = -1; }
    this.flash.forEach((f, i) => { f.e *= Math.exp(-dt * f.k); const c = U.uFlashCol.value[i]; c.copy(f.c).multiplyScalar(f.e < 0.004 ? 0 : f.e * 0.5); }); U.uFlashOn.value = this.flash.some((f) => f.e >= 0.004) ? 1 : 0;
  }
}
