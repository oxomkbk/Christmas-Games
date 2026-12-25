import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patch, shader, treeDance, U } from '../core/shared';
import { Rng, TAU } from '../core/rng';
import { crystalMaterial, type Envs } from './Env';
import { starGeometry, TREE } from './Tree';
import { PX } from './Sky';

/** The crown of the tree: gold filigree, cut crystal, a living core and soft shafts of light. */
export class TreeStar {
  group = new THREE.Group(); glow = { value: 0.35 }; hit: THREE.Mesh;
  private tmp = new THREE.Vector3(); private rings: THREE.Object3D[] = []; private burst: THREE.Object3D;
  constructor(envs: Envs) {
    const g = this.group; g.position.set(0, TREE.starY, 0);
    const gold = patch(new THREE.MeshStandardMaterial({ color: 0xe9b65c, metalness: 1, roughness: 0.2, envMap: envs.ornament, envMapIntensity: 1.2 }), { key: 'stargold', uniforms: { uGlow: this.glow }, fragmentPars: 'uniform float uGlow;', emissive: 'totalEmissiveRadiance += vec3(1.,.55,.18)*(.08+uGlow*.34);' });
    // beveled frame: star outline swept with a rhombic section
    const frame = (R: number, r: number, w: number, d: number) => {
      const pt = (i: number, k: number) => { const a = (i / 10) * TAU, q = (i % 2 ? r : R) * k; return [Math.sin(a) * q, Math.cos(a) * q]; }, p: number[] = [];
      for (let i = 0; i < 10; i++) { const ks = [[1 + w, 0], [1, d], [1 - w, 0], [1, -d]]; for (let e = 0; e < 4; e++) { const [k0, z0] = ks[e], [k1, z1] = ks[(e + 1) % 4]; const a = pt(i, k0), b = pt(i + 1, k0), c = pt(i, k1), f = pt(i + 1, k1); p.push(a[0], a[1], z0, c[0], c[1], z1, b[0], b[1], z0, b[0], b[1], z0, c[0], c[1], z1, f[0], f[1], z1); } }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q;
    };
    g.add(new THREE.Mesh(frame(2.75, 1.16, 0.055, 0.17), gold), new THREE.Mesh(frame(1.55, 0.65, 0.06, 0.42), gold));
    const cry = new THREE.Mesh(starGeometry(5, 2.5, 1.05, 0.62), crystalMaterial(envs.equirect, { tint: 0xffe2a8, glow: this.glow, opacity: 0.82 })); cry.renderOrder = 6; g.add(cry);
    // sunburst of alternating gold and crystal spikes behind
    const spikes = (n: number, L: (i: number) => number, w: number) => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const c = new THREE.ConeGeometry(w, L(i), 4).toNonIndexed(); c.scale(1, 1, 0.55); c.translate(0, L(i) / 2 + 0.9, 0); c.rotateZ((i / n) * TAU); l.push(c); } return mergeGeometries(l)!; };
    this.burst = new THREE.Group(); this.burst.add(new THREE.Mesh(spikes(20, (i) => (i % 2 ? 1.7 : 2.7), 0.075), gold), new THREE.Mesh(spikes(20, (i) => (i % 2 ? 2.2 : 1.2), 0.11).rotateZ(TAU / 40), crystalMaterial(envs.equirect, { tint: 0xfff0d0, glow: this.glow, opacity: 0.75 }))); g.add(this.burst);
    for (let k = 0; k < 2; k++) {
      const R = k ? 3.5 : 3.05, o = new THREE.Group(), l: THREE.BufferGeometry[] = [new THREE.TorusGeometry(R, 0.03, 6, 90)];
      for (let i = 0; i < 18; i++) { const b = i % 3 ? new THREE.SphereGeometry(0.06, 8, 6) : new THREE.OctahedronGeometry(0.15); const q = b.index ? b.toNonIndexed() : b; q.translate(Math.cos((i / 18) * TAU) * R, Math.sin((i / 18) * TAU) * R, 0); l.push(q); }
      o.add(new THREE.Mesh(mergeGeometries(l.map((q) => (q.index ? q.toNonIndexed() : q)))!, gold)); o.rotation.x = k ? 0.5 : -0.35; g.add(o); this.rings.push(o);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.34, 3.2, 10), gold); stem.position.y = -2.9; g.add(stem);

    const quad = (size: number, fs: string, order: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
        uniforms: { uGlow: this.glow, uS: { value: size } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 q; uniform float uS; void main(){ q = uv*2.-1.; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xyz *= 1.-1.2/max(-mv.z,2.); mv.xy += position.xy*uS; gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'varying vec2 q; uniform float uGlow; void main(){ float d = length(q), a = atan(q.y,q.x); if(d>1.) discard;' + fs + '}',
      })); m.renderOrder = order; m.frustumCulled = false; g.add(m); return m;
    };
    quad(9, 'float c = exp(-d*d*150.)*4.2+exp(-d*9.)*.55; gl_FragColor = vec4(vec3(1.,.80,.46)*c*(.35+uGlow)*(.94+.06*sin(uTime*3.1)),1.);', 8);
    // slow, uneven shafts
    quad(44, `float r = 0.; r += pow(.5+.5*sin(a*7.+uTime*.11),9.); r += .8*pow(.5+.5*sin(a*11.-uTime*.08+1.7),14.); r += .5*pow(.5+.5*sin(a*19.+uTime*.05+.6),18.);
      float five = pow(abs(cos((a-1.5708)*2.5)),70.); float f = exp(-d*5.2)*pow(1.-d,1.4);
      gl_FragColor = vec4(vec3(1.,.74,.38)*(r*.20+five*.38+.05)*f*uGlow*1.15,1.);`, 7);

    const n = 420, r = new Rng(8), p = new Float32Array(n * 4); for (let i = 0; i < n; i++) p.set([r.next(), r.next(), r.next(), r.next()], i * 4);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); sg.setAttribute('aR', new THREE.BufferAttribute(p, 4));
    const sp = new THREE.Points(sg, shader({
      uniforms: { uGlow: this.glow, uPx: PX }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR; varying float vA; uniform float uGlow, uPx; void main(){ float t = fract(aR.x+uTime*(.05+.05*aR.w)); float a = aR.y*6.2832+t*2.5, b = (aR.z-.5)*2.4; float R = 1.2+t*5.2;
        vec3 p = vec3(cos(a)*cos(b)*R, sin(b)*R-t*t*3., sin(a)*cos(b)*R); vA = sin(t*3.1416)*(.3+.7*pow(.5+.5*sin(uTime*6.+aR.w*50.),3.))*(uGlow+.15); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = max(1.6*uPx,(26.+44.*aR.w)*uPx*3./-mv.z*.9); }`,
      fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = length(q); if(d>1.) discard; float s = exp(-d*d*7.)+.6*exp(-abs(q.x)*14.)*exp(-abs(q.y)*3.)+.6*exp(-abs(q.y)*14.)*exp(-abs(q.x)*3.); gl_FragColor = vec4(vec3(1.,.8,.45)*s*vA*2.4,1.); }',
    })); sp.frustumCulled = false; sp.renderOrder = 9; g.add(sp);
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(4.2, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); this.hit.userData.kind = 'treeStar'; g.add(this.hit);
  }
  update(t: number, cam: THREE.Camera) {
    treeDance(this.group.position.set(0, TREE.starY, 0)); treeDance(this.tmp.set(0, TREE.starY - 4, 0)); this.group.rotation.z = -Math.atan2(this.group.position.x - this.tmp.x, 4);
    const a = Math.atan2(cam.position.x, cam.position.z); let d = a - this.group.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * 0.03 + 0; this.burst.rotation.z = t * 0.06; this.rings[0].rotation.z = -t * 0.14; this.rings[1].rotation.z = t * 0.1;
    this.rings[0].rotation.y = Math.sin(t * 0.2) * 0.35; this.rings[1].rotation.y = Math.cos(t * 0.16) * 0.4;
    const gl = this.glow.value; U.uStarPow.value = (gl < 1 ? gl : 1 + (gl - 1) * 0.28) * (0.96 + 0.04 * Math.sin(t * 2.3));
  }
}
