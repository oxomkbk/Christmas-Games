import * as THREE from 'three';
import { shader } from '../core/shared';
import { clamp, Rng, TAU } from '../core/rng';
import { PX } from '../world/Sky';

export type Formation = 'tree' | 'snowflake' | 'heart' | 'sleigh' | 'star' | 'en' | 'zh' | 'name';
const SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';

/** Thousands of lights that fly along curved paths into pictures and words. */
export class Drones {
  points: THREE.Points; group = new THREE.Group(); n: number; private from; private to; private cf; private ct; u = { uK: { value: 1 }, uOn: { value: 0 }, uPx: PX }; private r = new Rng(77); active = false; center = new THREE.Vector3(0, 110, -70); name = ''; private t = 0; private dur = 2.6; private seq: { f: Formation; hold: number }[] = []; private hold = 0; private fade = 0; aspect = 1.7; onForm?: (f: Formation) => void; onEnd?: () => void; private portrait = false;
  constructor(n = 2800) {
    this.n = n; const g = new THREE.BufferGeometry(), mk = (k: number) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute; this.from = mk(3); this.to = mk(3); this.cf = mk(3); this.ct = mk(3); const s = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) s[i] = this.r.next();
    g.setAttribute('position', this.from); g.setAttribute('aTo', this.to); g.setAttribute('aCF', this.cf); g.setAttribute('aCT', this.ct); g.setAttribute('aR', new THREE.BufferAttribute(s, 2));
    this.points = new THREE.Points(g, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: /* glsl */ `attribute vec3 aTo, aCF, aCT; attribute vec2 aR; varying vec3 vC; uniform float uK, uOn, uPx;
        void main(){ float k = clamp((uK*1.45-aR.x*.45),0.,1.); k = k*k*k*(k*(k*6.-15.)+10.); vec3 a = position, b = aTo; vec3 p = mix(a,b,k); float arc = sin(k*3.14159); vec3 d = b-a; p += normalize(vec3(-d.y,d.x,8.)+.01)*arc*(3.+length(d)*.16)*(aR.y*2.-1.); p.z += arc*14.*(aR.y-.3);
          p += vec3(sin(uTime*.9+aR.x*40.),cos(uTime*.8+aR.y*40.),sin(uTime*.7+aR.x*20.))*.10; vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; float s = 1.25*length(modelMatrix[0].xyz)*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.); float q = max(s,2.6*uPx);
          vec3 c = mix(aCF,aCT,smoothstep(.45,1.,k)); vC = c*uOn*(.88+.12*sin(uTime*3.+aR.x*50.))*(1.-.35*arc)*min(1.,s/q+.45); gl_PointSize = uOn>.003?min(q,20.*uPx):0.; }`,
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord*2.-1.); if(d>1.) discard; gl_FragColor = vec4(vC*(smoothstep(.6,.2,d)*3.9+pow(1.-d,2.)*1.2),1.); }' })); this.points.frustumCulled = false; this.points.renderOrder = 7; this.points.name = 'drones'; this.group.add(this.points); this.group.position.copy(this.center);
  }
  private sample(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): { p: number[]; c: number[] }[] {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.lineCap = g.lineJoin = 'round'; draw(g); const d = g.getImageData(0, 0, w, h).data; let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) area++;
    // hexagonal lattice with just enough spacing to use every drone: evenly filled, sharp strokes
    let st = Math.sqrt(area / this.n) * 1.07, best: { p: number[]; c: number[] }[] = []; for (let tr = 0; tr < 12; tr++) { best = []; let row = 0; for (let y = st / 2; y < h; y += st * 0.866, row++) for (let x = (row % 2) * st * 0.5; x < w; x += st) { const i = (Math.floor(y) * w + Math.floor(x)) * 4; if (d[i + 3] > 120) best.push({ p: [x - w / 2, h / 2 - y], c: [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255] }); } if (best.length > this.n) st *= 1.03; else if (best.length < this.n * 0.93) st *= 0.97; else break; } return best;
  }
  private shape(f: Formation) {
    const P = this.portrait, gold = '#ffb24a', pale = '#ffe2ac';
    const text = (lines: string[], size: number, font: (s: number) => string, c: string) => { const m = document.createElement('canvas').getContext('2d')!; m.font = font(size); const w = Math.max(...lines.map((l) => m.measureText(l).width)) + 60, h = lines.length * size * 1.18 + 40; return { w, h, pts: this.sample(Math.ceil(w), Math.ceil(h), (g) => { g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; lines.forEach((l, i) => g.fillText(l, w / 2, 20 + size * 1.18 * (i + 0.5))); }) }; };
    const zh = (s: number) => `700 ${s}px ${SERIF}`, en = (s: number) => `600 ${s}px "Cormorant Garamond",Georgia,serif`;
    if (f === 'zh') return { ...text(P ? ['圣诞', '快乐'] : ['圣诞快乐'], 260, zh, gold), W: P ? 86 : 178 }; if (f === 'en') return { ...text(P ? ['MERRY', 'CHRISTMAS'] : ['MERRY CHRISTMAS'], 200, en, pale), W: P ? 112 : 224 };
    if (f === 'name') { const cj = /[\u3400-\u9fff]/.test(this.name), n = [...this.name].length; return { ...text([this.name], 240, cj ? zh : en, '#ff9f86'), W: Math.min(P ? 110 : 190, n * (cj ? 46 : 26) + 20) }; }
    const S = 640; return { w: S, h: S, W: 78, pts: this.sample(S, S, (g) => { g.translate(S / 2, S / 2);
      if (f === 'heart') { const path = (k: number) => { g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; g.lineTo(16 * Math.sin(a) ** 3 * 17 * k, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 17 * k - 20 * k); } g.closePath(); }; g.lineWidth = 40; g.strokeStyle = '#ff3b3a'; path(1); g.stroke(); g.fillStyle = '#ff8f7a'; path(0.62); g.fill(); }
      if (f === 'star') { const path = (R: number, r: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = i % 2 ? r : R; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.closePath(); }; g.lineWidth = 30; g.strokeStyle = gold; path(290, 118); g.stroke(); g.fillStyle = pale; path(168, 68); g.fill(); }
      if (f === 'snowflake') { g.lineWidth = 19; for (let i = 0; i < 6; i++) { g.strokeStyle = '#d6ecff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 296); g.stroke(); g.strokeStyle = '#7fc0ff'; for (const [y, l] of [[104, 66], [176, 84], [246, 44]]) { g.beginPath(); g.moveTo(-l, y + l * 0.62); g.lineTo(0, y); g.lineTo(l, y + l * 0.62); g.stroke(); } g.rotate(Math.PI / 3); } }
      if (f === 'tree') { g.fillStyle = '#2fdc7c'; for (const [y0, y1, w] of [[-215, -62, 112], [-118, 74, 168], [2, 222, 232]]) { g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y1); g.quadraticCurveTo(0, y1 - 38, -w, y1); g.closePath(); g.fill(); } g.fillStyle = '#c07a3a'; g.fillRect(-30, 206, 60, 74); g.fillStyle = '#ff4a3a'; for (const [x, y] of [[-34, -96], [30, -84], [-84, 30], [6, 12], [84, 38], [-140, 176], [-54, 150], [44, 166], [136, 172]]) { g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill(); } g.strokeStyle = gold; g.lineWidth = 15; for (const [y, w] of [[-70, 62], [66, 116], [198, 190]]) { g.beginPath(); g.moveTo(-w, y - 22); g.quadraticCurveTo(0, y + 26, w, y - 50); g.stroke(); } g.fillStyle = '#ffd87a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = i % 2 ? 24 : 58; g.lineTo(Math.sin(a) * q, -240 - Math.cos(a) * q); } g.fill(); }
      if (f === 'sleigh') { g.scale(1.08, 1.08); g.translate(-10, 20); g.lineWidth = 13; g.strokeStyle = gold; g.beginPath(); g.moveTo(-290, 92); g.lineTo(-96, 92); g.quadraticCurveTo(-58, 92, -62, 56); g.stroke(); g.fillStyle = '#ff4a34'; g.beginPath(); g.moveTo(-296, -40); g.quadraticCurveTo(-292, 58, -230, 62); g.lineTo(-110, 60); g.quadraticCurveTo(-78, 46, -76, -8); g.quadraticCurveTo(-130, 12, -176, 0); g.quadraticCurveTo(-250, -8, -296, -40); g.fill(); g.fillStyle = pale; g.beginPath(); g.ellipse(-170, -52, 30, 42, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(-164, -108, 19, 0, TAU); g.fill(); g.strokeStyle = pale; g.lineWidth = 7; g.beginPath(); g.moveTo(-90, 20); g.quadraticCurveTo(20, -6, 230, -40); g.stroke(); for (let i = 0; i < 2; i++) { const x = 20 + i * 176, y = -6 - i * 26; g.fillStyle = '#ffc27a'; g.strokeStyle = '#ffc27a'; g.beginPath(); g.ellipse(x, y, 54, 24, -0.12, 0, TAU); g.fill(); g.lineWidth = 17; g.beginPath(); g.moveTo(x + 44, y - 8); g.lineTo(x + 72, y - 54); g.stroke(); g.beginPath(); g.ellipse(x + 88, y - 60, 22, 11, 0.2, 0, TAU); g.fill(); g.lineWidth = 9; for (const [a, b, c, d] of [[34, 12, 74, 40], [22, 16, 20, 66], [-38, 12, -74, 48], [-28, 16, -20, 66]]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(x + 72, y - 64); g.lineTo(x + 56, y - 100); g.lineTo(x + 72, y - 124); g.moveTo(x + 62, y - 90); g.lineTo(x + 84, y - 104); g.stroke(); } }
    }) };
  }
  private book = new Map<string, ReturnType<Drones['shape']>>();
  private look(f: Formation) { const k = f + (this.portrait ? '|' : '-') + (f === 'name' ? this.name : ''); let s = this.book.get(k); if (!s) this.book.set(k, (s = this.shape(f))); return s; }
  /** Work the pictures out ahead of time. */
  prime(L: Formation[]) { this.portrait = this.aspect < 0.9; L.forEach((f) => this.look(f)); }
  private set(f: Formation) {
    const s = this.look(f), k = s.W / s.w, r = this.r, n = this.n, cur: { i: number; x: number; y: number }[] = []; // bake current positions into "from"
    const tr = this.to, fr = this.from; for (let i = 0; i < n; i++) { fr.setXYZ(i, tr.getX(i), tr.getY(i), tr.getZ(i)); this.cf.setXYZ(i, this.ct.getX(i), this.ct.getY(i), this.ct.getZ(i)); cur.push({ i, x: tr.getX(i), y: tr.getY(i) }); }
    const L: { x: number; y: number; z: number; c: number[] }[] = s.pts.slice(0, n).map((q) => ({ x: q.p[0] * k, y: q.p[1] * k, z: 0, c: q.c })), m = L.length; for (let i = m; i < n; i++) { const q = L[Math.floor(r.next() * m)]; L.push({ x: q.x + r.gauss() * 0.3, y: q.y + r.gauss() * 0.3, z: r.range(-1, 1), c: q.c.map((v) => v * 0.5) }); }
    const srt = <T extends { x: number; y: number }>(a: T[]) => { a.sort((p, q) => p.x - q.x); const w = Math.ceil(Math.sqrt(n) * 1.3), o: T[] = []; for (let i = 0; i < n; i += w) o.push(...a.slice(i, i + w).sort((p, q) => p.y - q.y)); return o; }; const A = srt(cur), B = srt(L); // neighbours stay neighbours, so paths rarely cross
    A.forEach((a, j) => { const b = B[j]; tr.setXYZ(a.i, b.x, b.y, b.z); this.ct.setXYZ(a.i, b.c[0] ** 1.8, b.c[1] ** 1.8, b.c[2] ** 1.8); }); [tr, fr, this.cf, this.ct].forEach((b) => (b.needsUpdate = true)); this.u.uK.value = 0; this.t = 0; this.onForm?.(f);
  }
  /** Take off from beyond the rooftops and fly the given sequence. */
  start(seq: { f: Formation; hold: number }[], cam: THREE.Vector3, visibleW: number, dur = 2.6) {
    this.portrait = this.aspect < 0.9; this.dur = dur; const n = this.n; if (!this.active) for (let i = 0; i < n; i++) { const c = 56; this.to.setXYZ(i, ((i % c) / c - 0.5) * 150, -104 - this.r.next() * 3, (Math.floor(i / c) / (n / c) - 0.5) * 50); this.ct.setXYZ(i, 1, 0.55, 0.2); }
    const d = cam.clone().sub(this.center).setY(0).normalize(); this.group.rotation.y = Math.atan2(d.x, d.z); this.group.scale.setScalar(clamp((visibleW * 0.88) / (this.portrait ? 128 : 224), 0.3, 1.15)); this.active = true; this.fade = 1; this.seq = seq.filter((s) => s.f !== 'name' || this.name.trim()); const s = this.seq.shift(); if (s) { this.set(s.f); this.hold = s.hold; }
  }
  stop() { this.seq = []; this.hold = 0; this.fade = 0; }
  update(dt: number) {
    this.points.visible = this.active;
    const o = this.u.uOn; o.value += (this.fade - o.value) * (1 - Math.exp(-dt * (this.fade ? 1.6 : 1.1))); if (!this.active) return; this.t += dt; this.u.uK.value = clamp(this.t / this.dur);
    if (this.t > this.dur + this.hold && this.fade) { const s = this.seq.shift(); if (s) { this.set(s.f); this.hold = s.hold; } else { this.fade = 0; this.onEnd?.(); } } if (!this.fade && o.value < 0.004) { this.active = false; o.value = 0; }
  }
}
