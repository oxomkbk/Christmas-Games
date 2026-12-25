import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patch, shader, U } from '../core/shared';
import { clamp, lerp, Rng, smooth, TAU } from '../core/rng';
import { bark, velvet } from '../textures/procedural';
import { crystalMaterial, type Envs } from './Env';
import { PX } from './Sky';
import { Wedges } from './Detail';

export const TREE = { base: 3.2, top: 41.2, starY: 44.6 };
export const treeRadius = (y: number) => { const t = clamp((y - TREE.base) / (TREE.top - TREE.base)); return 13.4 * Math.pow(1 - t, 0.88) + 0.22; };

/** Brightness of one fairy light. Shared by the bulbs and by the needles they light up. */
export const GLSL_FAIRY = /* glsl */ `
uniform float uWake, uPattern, uPatternPrev, uPatternMix; uniform vec4 uTouch;
float touchRing(float h, float a){ float da = a-uTouch.y; da = atan(sin(da),cos(da)); float d = length(vec2((h-uTouch.x)*2.7,da)); float r = uTouch.z*1.25; return uTouch.w*exp(-pow((d-r)*6.5,2.))*exp(-uTouch.z*.9); }
float fairyPat(float id, float h, float s, float a){
  float t = uTime;
  if(id<.5) return .82+.18*sin(t*.9+s*40.)*sin(t*.37+s*17.);                       // breathing
  if(id<1.5) return .22+1.25*pow(.5+.5*sin(t*(1.6+s*2.2)+s*70.),5.);               // twinkle
  if(id<2.5) return .28+1.05*pow(.5+.5*sin(h*15.-t*1.7),3.);                       // rising wave
  if(id<3.5) return .22+1.15*pow(.5+.5*sin(a*2.+h*17.-t*1.5),4.);                  // spiral
  if(id<4.5) return .85+.15*sin(t+s*30.);                                          // jewel colours
  if(id<5.5) return .20+1.3*pow(fract(h*1.4+s*.6+t*.16),6.);                       // falling snow
  return .30+.75*pow(.5+.5*sin(a*3.+h*22.-t*3.2),3.)+1.5*uBeat*step(fract(s*5.+floor(t*2.1)*.37),.55); // party: racing spiral, beat flashes
}
float fairy(float h, float s, float a){
  float on = smoothstep(h*1.04-.05, h*1.04, uTreeLit*1.05)*smoothstep(uWake-.03,uWake+.01,h);
  float p = mix(fairyPat(uPatternPrev,h,s,a), fairyPat(uPattern,h,s,a), uPatternMix);
  float front = exp(-pow((uTreeLit*1.05-h)*13.,2.))*step(uTreeLit,.995)*2.2+exp(-pow((h-uWake)*15.,2.))*step(-.1,uWake)*2.6;       // bright wave-front while waking
  return (on*(p+front)*uTreePow + uTreeLow*(.6+.4*sin(uTime+s*50.)))*(.93+.07*sin(uTime*7.+s*300.))+touchRing(h,a)*7.;
}
vec3 fairyCol(float s, float h, float a){
  vec3 w = mix(vec3(1.,.60,.22),vec3(1.,.76,.44),fract(s*7.3));
  float j = step(3.5,uPattern)*step(uPattern,4.5)*uPatternMix; j = max(j, step(fract(s*31.7),.30)*.92);  // jewel-coloured bulbs among the gold
  float k = fract(s*13.7);
  vec3 jc = k<.3?vec3(1.,.16,.09):k<.52?vec3(.16,1.,.36):k<.72?vec3(.22,.45,1.):vec3(1.,.66,.22);
  vec3 c = mix(w*uTreeCol*vec3(1.,1.35,2.2),jc*1.5,j);
  c = mix(c, hue(a*.16+h*.9-uTime*.22)*1.35+.12, uParty);
  return mix(c, hue(uTime*.35+h*1.2+a*.2)*1.5+.15, clamp(touchRing(h,a),0.,1.)*.8);
}`;

export interface Anchor { p: THREE.Vector3; out: THREE.Vector3; h: number; a: number; edge: number }

export class ChristmasTree {
  group = new THREE.Group(); anchors: Anchor[] = []; private rng = new Rng(1225);
  pick: { mesh: THREE.InstancedMesh; kind: string }[] = [];
  lightCount = 0;
  constructor(tex: { map: THREE.Texture; aux: THREE.Texture }, private envs: Envs, density = 1) {
    this.group.name = 'christmas-tree';
    this.foliage(tex, density); this.decorate(density); this.ribbons(); this.garlands(density);
  }

  private foliage(tex: { map: THREE.Texture; aux: THREE.Texture }, density: number) {
    const r = this.rng, mats: THREE.Matrix4[] = [], A: number[] = [], lights: number[] = [], limbs: THREE.Matrix4[] = [], snowM: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3(), side = new THREE.Vector3();
    const TIERS = 25;
    for (let i = 0; i < TIERS; i++) {
      const t0 = Math.pow(i / TIERS, 0.94), yT = lerp(TREE.base + 0.6, TREE.top - 0.4, t0), gap = 1.75 * (1 - 0.45 * t0);
      const n = Math.round(lerp(25, 8, t0));
      for (let k = 0; k < n * 2; k++) {
        const filler = k >= n, a = (k / n) * TAU + i * 2.4 + r.range(-0.12, 0.12) + (filler ? 0.13 : 0);
        const y0 = yT + (filler ? r.range(0.35, 0.8) * gap : r.range(-0.25, 0.25) * gap);
        if (y0 > TREE.top) continue;
        const lop = 1 + 0.07 * Math.sin(a * 2 + 1.3 + y0 * 0.1) + 0.035 * Math.sin(a * 5 + y0 * 0.7);
        const L = treeRadius(y0) * lop * (filler ? r.range(0.62, 0.80) : r.range(0.94, 1.13));
        const rise = lerp(0.04, 0.5, t0 * t0), sag = lerp(0.36, 0.2, t0) * r.range(0.85, 1.2);
        out(Z, a);
        const at = (s: number, o: THREE.Vector3) => o.set(Z.x * L * s, y0 + 0.9 + L * (rise * s - sag * s * s + 0.10 * s * s * s * s), Z.z * L * s);
        side.crossVectors(up, Z).normalize();
        // the limb itself, in three tapering sections
        for (let q = 0; q < 3; q++) { at(q / 3, P); at((q + 1) / 3 * 0.96, T); const d = T.clone().sub(P), l = d.length(); d.normalize(); const w = (0.035 + 0.011 * L) * (1 - q * 0.27); X.crossVectors(up, d).normalize(); Y.crossVectors(d, X); limbs.push(new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(w), Y.clone().multiplyScalar(w), d.multiplyScalar(l)).setPosition(P)); }
        const step = 0.60 / density / (0.55 + 0.45 * Math.min(1, L / 7)), m = Math.max(2, Math.ceil((L * 0.76) / step));
        for (let j = 0; j <= m; j++) {
          const s = 0.24 + 0.76 * (j / m), tip = j === m;
          at(s, P); at(Math.min(1, s + 0.04), T); at(s - 0.04, Q); T.sub(Q).normalize();
          for (const sd of tip ? [0] : [-1, 1]) {
            const spread = sd * lerp(1.05, 0.42, s) + r.range(-0.18, 0.18);
            Q.copy(T).multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread));
            Q.y -= r.range(0.10, 0.62) * (0.5 + 0.5 * s) * (1 - 0.55 * t0); Q.normalize();
            const size = lerp(1.9, 3.1, Math.min(1, L / 11)) * lerp(1.05, 0.86, s) * r.range(0.82, 1.18) * (tip ? 1.08 : 1) / Math.sqrt(density);
            X.crossVectors(up, Q).normalize(); Y.crossVectors(Q, X).normalize();
            const roll = r.range(-0.55, 0.55) - sd * 0.25; X.applyAxisAngle(Q, roll); Y.applyAxisAngle(Q, roll);
            mats.push(new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(size), Y.clone().multiplyScalar(size), Q.clone().multiplyScalar(size)).setPosition(P));
            const ao = smooth(0.18, 0.98, s * (filler ? 0.8 : 1)), seed = r.next(), h = clamp((P.y + Q.y * size - 2) / 40);
            const lv = r.range(0.45, 0.93), lu = r.range(-0.16, 0.16) * (1.2 - lv), has = s > 0.42 && r.chance(0.42 + 0.3 * s) ? 1 : 0;
            A.push(ao, seed, has ? lv : -9, lu, h, a, size, 0);
            const end = P.clone().addScaledVector(Q, size * 0.72).addScaledVector(Y, size * -0.10);
            if (has) {
              const lp = P.clone().addScaledVector(Q, size * lv).addScaledVector(X, size * lu).addScaledVector(Y, size * (0.03 - 0.17 * lv * lv - Math.abs(lu) * 0.3) + 0.06);
              lights.push(lp.x, lp.y, lp.z, h, seed, a, 0.75 + 0.5 * r.next());
              if (s > 0.7 && r.chance(0.32)) { const v2 = r.range(0.2, 0.5); const q2 = P.clone().addScaledVector(Q, size * v2).addScaledVector(X, size * r.range(-0.2, 0.2)); lights.push(q2.x, q2.y + 0.05, q2.z, h, r.next(), a, 0.6); }
            }
            if (s > 0.8 && !filler) this.anchors.push({ p: end, out: Z.clone(), h, a, edge: s });
            // pillows of settled snow
            if (r.chance(0.24 * smooth(0.35, 0.8, s)) && Y.y > 0.55) { const c = P.clone().addScaledVector(Q, size * r.range(0.25, 0.6)).addScaledVector(Y, size * 0.015), w = size * r.range(0.12, 0.23); snowM.push(new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(w * 0.8), Y.clone().multiplyScalar(w * 0.30), Q.clone().multiplyScalar(w * r.range(1.1, 1.9))).setPosition(c)); }
          }
        }
      }
    }
    // spray geometry: a drooping, slightly folded card with a second hanging layer for body
    const card = (drop: number, wide: number, rows: number) => {
      const g = new THREE.PlaneGeometry(1, 1, 2, rows), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const u = uv.getX(i) - 0.5, v = uv.getY(i); p.setXYZ(i, u * 0.5 * wide, -0.17 * v * v - Math.abs(u) * 0.5 * drop * (0.4 + v), v); }
      g.computeVertexNormals(); return g;
    };
    const lower = card(1.5, 0.92, density < 0.8 ? 1 : 3); lower.translate(0, -0.03, 0.02);
    const geo = mergeGeometries([card(0.35, 1.12, density < 0.8 ? 2 : 4), lower])!;
    const n = mats.length, a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a1.set(A.slice(i * 8, i * 8 + 4), i * 4); a2.set(A.slice(i * 8 + 4, i * 8 + 7), i * 3); }
    geo.setAttribute('aF', new THREE.InstancedBufferAttribute(a1, 4)); geo.setAttribute('aG', new THREE.InstancedBufferAttribute(a2, 3));
    const mat = patch(new THREE.MeshStandardMaterial({ map: tex.map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.74, alphaToCoverage: true }), foliagePatch(tex.aux, true));
    const mesh = new THREE.InstancedMesh(geo, mat, n); mats.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'needles';
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.map, alphaTest: 0.42 });
    this.group.add(mesh);
    { const lo = card(1.5, 0.92, 1); lo.translate(0, -0.03, 0.02); this.wedges.push(new Wedges(mesh, mergeGeometries([card(0.35, 1.12, 1), lo])!, 62, this.group)); }
    // a dark heart, so that what lies behind the tree is never worked out
    { const P: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const y = lerp(TREE.base + 1.2, TREE.top - 2, i / 14); P.push(new THREE.Vector2(treeRadius(y) * 0.46, y)); } const hm = new THREE.Mesh(new THREE.LatheGeometry(P, 20), shader({ vertexShader: 'varying vec3 vP; void main(){ vP = treeDance((modelMatrix*vec4(position,1.)).xyz); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }', fragmentShader: 'varying vec3 vP; void main(){ vec3 c = vec3(.006,.013,.011)+uTreeCol*uTreePow*uTreeLit*.010*(.4+.6*texture2D(uNoise,vP.xz*.2+vP.y*.13).r); gl_FragColor = vec4(applyFog(c,vP,cameraPosition),1.); }' })); hm.renderOrder = -2; hm.frustumCulled = false; hm.name = 'heart'; this.group.add(hm); }

    const b = bark(); b.map.repeat.set(3, 9); b.normalMap.repeat.set(3, 9);
    const bm = patch(new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, roughness: 0.95 }), { tree: true, key: 'bark', light: 'wl *= .45;' });
    const tg = new THREE.CylinderGeometry(0.12, 1.15, 42, 18, 14), tp = tg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) + 21, a = Math.atan2(tp.getZ(i), tp.getX(i)), k = 1 + 0.35 * smooth(5, 0, y) * (0.6 + 0.4 * Math.sin(a * 5)) + 0.05 * Math.sin(a * 9 + y); tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); }
    tg.computeVertexNormals(); const trunk = new THREE.Mesh(tg, bm); trunk.position.y = 20.9; trunk.castShadow = true; this.group.add(trunk);
    const lg = new THREE.CylinderGeometry(0.72, 1, 1, 5, 1, true); lg.rotateX(Math.PI / 2); lg.translate(0, 0, 0.5);
    const lm = new THREE.InstancedMesh(lg, patch(new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 }), { tree: true, key: 'limb', snow: 0.8, light: 'wl *= .5;' }), limbs.length);
    limbs.forEach((m, i) => lm.setMatrixAt(i, m)); lm.frustumCulled = false; lm.name = 'noreflect'; this.group.add(lm);

    const sg = new THREE.SphereGeometry(1, density < 0.8 ? 8 : 11, density < 0.8 ? 5 : 7), sp = sg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(sp, i), k = 1 + 0.16 * Math.sin(v.x * 5 + v.z * 3) * Math.cos(v.z * 4.3); v.multiplyScalar(k); if (v.y < 0) v.y *= 0.35; sp.setXYZ(i, v.x, v.y, v.z); }
    sg.computeVertexNormals();
    const sm = new THREE.InstancedMesh(sg, patch(new THREE.MeshStandardMaterial({ color: 0xe6edf8, roughness: 0.85 }), { tree: true, key: 'tsnow', vertexWorld: 'vWP += windOffset(vWP);', light: 'wl *= .75;' }), snowM.length);
    snowM.forEach((m, i) => sm.setMatrixAt(i, m)); sm.receiveShadow = true; sm.frustumCulled = false; sm.name = 'noreflect'; this.group.add(sm); { const lo = new THREE.SphereGeometry(1, 6, 4), q = lo.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, q.getY(i) * 0.35); lo.computeVertexNormals(); this.wedges.push(new Wedges(sm, lo, 46, this.group)); }

    // fairy lights
    const L = lights.length / 7, lp = new Float32Array(L * 3), la = new Float32Array(L * 4);
    for (let i = 0; i < L; i++) { lp.set(lights.slice(i * 7, i * 7 + 3), i * 3); la.set(lights.slice(i * 7 + 3, i * 7 + 7), i * 4); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); fg.setAttribute('aL', new THREE.BufferAttribute(la, 4));
    const pts = new THREE.Points(fg, bulbMaterial(true)); pts.frustumCulled = false; pts.renderOrder = 4; pts.name = 'fairy-lights'; this.group.add(pts); this.lightCount = L;
  }

  private wedges: Wedges[] = []; private balls: [THREE.InstancedMesh, THREE.BufferGeometry, THREE.BufferGeometry][] = [];
  /** Draw only the side that faces the camera, as finely as the distance deserves. */
  detail(cam: THREE.Vector3, all: boolean) { const up = U.uDance.value.w; for (const w of this.wedges) w.update(cam, all, up); const far = Math.hypot(cam.x, cam.z, Math.max(0, cam.y - 40)) > 52; for (const [m, a, b] of this.balls) { const g = far ? b : a; if (m.geometry !== g) m.geometry = g; } }

  /** Choose well-spaced hanging points on the outer shell. */
  private place(n: number, gap: number, taken: Anchor[], lo = 0, hi = 0.97): Anchor[] {
    const o: Anchor[] = [], r = this.rng;
    for (let k = 0; k < n * 14 && o.length < n; k++) {
      const a = r.pick(this.anchors); if (a.h < lo || a.h > hi) continue;
      let ok = true; for (const q of o) if (q.p.distanceToSquared(a.p) < gap * gap) { ok = false; break; } // well apart from its own kind
      if (ok) for (const q of taken) if (q.p.distanceToSquared(a.p) < 0.62) { ok = false; break; }
      if (ok) { o.push(a); taken.push(a); }
    }
    return o;
  }

  private decorate(density: number) {
    const r = this.rng, E = this.envs, taken: Anchor[] = [];
    const inst = (kind: string, geo: THREE.BufferGeometry, mat: THREE.Material, at: Anchor[], size: (a: Anchor) => number, drop: number, face = false) => {
      const m = new THREE.InstancedMesh(geo, mat, at.length), q = new THREE.Object3D();
      at.forEach((a, i) => {
        const s = size(a); q.position.copy(a.p).addScaledVector(a.out, 0.12); q.position.y -= drop; q.scale.setScalar(s);
        q.rotation.set(0, face ? Math.atan2(a.out.x, a.out.z) + r.range(-0.4, 0.4) : r.next() * TAU, 0); q.updateMatrix(); m.setMatrixAt(i, q.matrix);
      });
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.kind = kind; m.computeBoundingSphere(); this.group.add(m); this.pick.push({ mesh: m, kind }); if (kind === 'ball') this.balls.push([m, geo, simple]); return m;
    };
    const simple = (() => { const s = new THREE.SphereGeometry(1, 11, 7); s.translate(0, -1.12, 0); s.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.attributes.position.count * 3).fill(1), 3)); return s; })();
    const metal = (key: string, color: number, rough: number, metalness = 1, o: { emissive?: string; snow?: number; vc?: boolean } = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness, envMap: E.ornament, envMapIntensity: 1, vertexColors: !!o.vc }), {
      tree: true, key: 'orn' + (o.emissive ? key : '') + (o.vc ? 'v' : ''), snow: o.snow,
      vertexMain: 'float ph = instanceMatrix[3].x*3.1+instanceMatrix[3].z*2.3; transformed.x += transformed.y*sin(uTime*1.25+ph)*.10*(uWind+.35); transformed.z += transformed.y*cos(uTime*1.05+ph)*.10*(uWind+.35);',
      vertexWorld: 'vWP += windOffset(vWP);', emissive: o.emissive,
      // reflections brighten and dim with the tree's own lights
      final: 'outgoingLight *= .42+.58*clamp(uTreeLit*uTreePow+uTreeLow,0.,1.2); outgoingLight += diffuseColor.rgb*pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.)*worldLight(vWP,wN)*.35;',
    });
    const ball = (() => {
      const s = density < 0.8 ? new THREE.SphereGeometry(1, 13, 9) : new THREE.SphereGeometry(1, 20, 13); s.translate(0, -1.12, 0);
      const c = new THREE.CylinderGeometry(0.2, 0.24, 0.2, 8); c.translate(0, -0.08, 0);
      const t = new THREE.TorusGeometry(0.1, 0.025, 4, 8); t.translate(0, 0.08, 0);
      const vc = (g: THREE.BufferGeometry, a: number, b: number, d: number) => { const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([a, b, d], i * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
      return mergeGeometries([vc(s, 1, 1, 1), vc(c, 1.2, 1.1, 0.9), vc(t, 1.2, 1.1, 0.9)])!;
    })();
    const sz = (a: number, b: number) => (q: Anchor) => r.range(a, b) * (1 - 0.35 * q.h);
    const N = (n: number) => Math.round(n * Math.sqrt(density));
    inst('ball', ball, metal('red', 0x8c0610, 0.09, 0.92, { vc: true }), this.place(N(300), 1.25, taken), sz(0.46, 0.72), 0.05);
    inst('ball', ball, metal('gold', 0xd9a650, 0.17, 1, { vc: true }), this.place(N(270), 1.15, taken), sz(0.38, 0.62), 0.05);
    inst('ball', ball, metal('silver', 0xc4cede, 0.13, 1, { vc: true }), this.place(N(130), 1.1, taken), sz(0.32, 0.52), 0.05);

    const drop = (() => { const g = new THREE.LatheGeometry([[0, 0.05], [0.10, 0], [0.42, -0.62], [0.46, -0.9], [0.30, -1.25], [0, -1.75]].map((p) => new THREE.Vector2(p[0], p[1])), 8); return g.toNonIndexed(); })();
    const crystal = crystalMaterial(E.equirect, { instanced: true, hang: true });
    inst('crystal', drop, crystal, this.place(N(170), 1.0, taken), sz(0.42, 0.66), 0.03);
    const ice = new THREE.ConeGeometry(0.11, 1.5, 6).toNonIndexed(); ice.rotateX(Math.PI); ice.translate(0, -0.75, 0);
    inst('icicle', ice, crystalMaterial(E.equirect, { tint: 0xd8ecff, hang: true, opacity: 0.8 }), this.place(N(380), 0.55, taken), sz(0.5, 1.05), -0.02);

    const star = starGeometry(5, 1, 0.42, 0.3); star.translate(0, -1, 0);
    inst('star', star, metal('star', 0xf0c878, 0.2), this.place(N(120), 1.1, taken), sz(0.34, 0.52), 0.05, true);
    inst('snowflake', flakeGeometry(), metal('flake', 0xe4ecfa, 0.22), this.place(N(140), 1.1, taken), sz(0.42, 0.66), 0.05, true);

    const bell = new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.32, -0.12], [0.42, -0.4], [0.5, -0.78], [0.72, -1.04], [0.76, -1.12], [0.68, -1.10], [0.44, -0.8], [0.36, -0.4], [0, -0.16]].map((p) => new THREE.Vector2(p[0], p[1])), 24);
    const clap = new THREE.SphereGeometry(0.17, 10, 8); clap.translate(0, -1.14, 0);
    inst('bell', mergeGeometries([bell, clap])!, metal('gold', 0xe2ae56, 0.2), this.place(N(84), 1.6, taken, 0, 0.8), sz(0.44, 0.66), 0.05);

    const lan = lanternGeometry(); inst('lantern', lan, metal('lantern', 0xffffff, 0.35, 1, { vc: true, emissive: 'if(vColor.r>1.5){ metalnessFactor=0.; float k=.75+.25*sin(uTime*9.+vWP.x*7.)*sin(uTime*5.3+vWP.z*3.); diffuseColor.rgb=vec3(.2); totalEmissiveRadiance += vec3(3.4,1.6,.5)*k*clamp(uTreeLit*uTreePow+uTreeLow+.2,0.,1.2); }' }), this.place(N(64), 2.4, taken, 0, 0.75), sz(0.62, 0.86), 0.05);
    const gift = giftGeometry(); gift.translate(0, -0.95, 0); inst('gift', gift, metal('gift', 0xffffff, 0.42, 0.25, { vc: true }), this.place(N(70), 2.0, taken, 0, 0.8), sz(0.34, 0.48), 0.05);
    const bow = bowGeometry(); inst('bow', bow, patch(new THREE.MeshStandardMaterial({ color: 0x8e0a16, roughness: 0.8, map: velvet(), side: THREE.DoubleSide }), { tree: true, key: 'velvet', snow: 0.35, vertexWorld: 'vWP += windOffset(vWP)*1.6;', final: SHEEN }), this.place(N(60), 2.6, taken, 0.02, 0.86), sz(0.75, 1.05), 0.0, true);
  }

  private ribbons() {
    // two velvet ribbons spiralling up through the boughs
    const mk = (turns: number, phase: number, w: number, color: number) => {
      const N = 1100, C = 6, pos: number[] = [], uv: number[] = [], idx: number[] = [], out3 = new THREE.Vector3();
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = phase + t * turns * TAU, y = lerp(5.2, 39.2, Math.pow(t, 0.9)) - 0.55 * Math.abs(Math.sin(a * 4.5)) * (1 - t * 0.7);
        const R = treeRadius(y) * (1.0 + 0.035 * Math.sin(a * 9)) + 0.18; out(out3, a);
        const W = w * (1 - 0.5 * t);
        for (let c = 0; c <= C; c++) { const v = c / C - 0.5, bulge = 0.16 * (1 - 4 * v * v) + 0.05 * Math.sin(a * 23 + v * 5); pos.push(out3.x * (R + bulge - v * 0.32), y + v * W, out3.z * (R + bulge - v * 0.32)); uv.push(t * 160, c / C); }
      }
      for (let i = 0; i < N; i++) for (let c = 0; c < C; c++) { const q = i * (C + 1) + c; idx.push(q, q + C + 1, q + 1, q + 1, q + C + 1, q + C + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color, roughness: 0.72, map: velvet(), side: THREE.DoubleSide, envMap: this.envs.ornament }), { tree: true,
        key: 'ribbon', vertexWorld: 'vWP += windOffset(vWP)*1.5;',
        rough: 'float ed = smoothstep(.085,.075,abs(abs(vMapUv.y-.5)-.41)); roughnessFactor = mix(roughnessFactor,.26,ed);',
        diffuse: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.60,.24), smoothstep(.085,.075,abs(abs(vMapUv.y-.5)-.41)));',
        emissive: 'metalnessFactor = smoothstep(.085,.075,abs(abs(vMapUv.y-.5)-.41));', final: SHEEN,
      }));
      m.frustumCulled = false; m.receiveShadow = true; this.group.add(m);
    };
    mk(5.5, 0.4, 1.0, 0x9a0b18); mk(5.5, 0.4 + Math.PI, 0.52, 0xb98a44);
  }

  private garlands(density: number) {
    const bead = (R: number, step: number, rows: number, off: number, color: number, metalness: number, rough: number) => {
      const M: THREE.Matrix4[] = [], v = new THREE.Vector3();
      for (let i = 0; i < rows; i++) {
        const y = lerp(6 + off, 38.5, Math.pow(i / rows, 0.92)), RR = treeRadius(y) + 0.1, sw = Math.max(5, Math.round(RR * 1.05)), n = Math.floor((TAU * RR) / step);
        for (let k = 0; k < n; k++) { const a = (k / n) * TAU + i * 1.7 + off, dip = Math.abs(Math.sin((a * sw) / 2)); out(v, a); const s = R * (k % 6 === 0 ? 1.55 : 1); M.push(new THREE.Matrix4().makeScale(s, s, s).setPosition(v.x * (RR + 0.12 * dip), y - 1.0 * dip * (RR / 13 + 0.35), v.z * (RR + 0.12 * dip))); }
      }
      const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, density < 0.8 ? 5 : 8, density < 0.8 ? 4 : 5), patch(new THREE.MeshStandardMaterial({ color, metalness, roughness: rough, envMap: this.envs.ornament }), { tree: true, key: 'bead', vertexWorld: 'vWP += windOffset(vWP);', final: 'outgoingLight *= .4+.6*clamp(uTreeLit*uTreePow+uTreeLow,0.,1.2);' }), M.length);
      M.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; m.name = 'noreflect'; this.group.add(m); this.wedges.push(new Wedges(m, new THREE.SphereGeometry(1, 4, 3), 40, this.group));
    };
    bead(0.088, 0.21, 11, 0, 0xe0aa52, 1, 0.2); bead(0.07, 0.19, 9, 1.6, 0xf3ead9, 0.15, 0.22);
  }
}

const SHEEN = 'outgoingLight += diffuseColor.rgb*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2)*(worldLight(vWP,wN)*.8+uMoonCol*.25);';
const out = (v: THREE.Vector3, a: number) => v.set(Math.sin(a), 0, Math.cos(a));

/** Shading for needle sprays, used by the great tree and by the forest. */
export function foliagePatch(aux: THREE.Texture, lit: boolean, snow = 1) {
  return {
    tree: lit, key: 'fol' + (lit ? 'L' : 'F') + snow, uniforms: { tAux: { value: aux } },
    vertexPars: lit ? `attribute vec4 aF; attribute vec3 aG; varying vec4 vF; varying vec3 vG;` : 'varying vec4 vF; varying vec3 vG;' + (lit ? '' : 'attribute vec2 aAO;'),
    vertexWorld: lit
      ? 'vF = aF; vG = aG; vWP += windOffset(vWP)*(1.+uv.y*.7);'
      : 'vF = vec4(aAO.x,aAO.y,0.,0.); vG = vec3(0.); vWP += windOffset(vWP)*uv.y;',
    fragmentPars: `varying vec4 vF; varying vec3 vG; uniform sampler2D tAux; float fSnow;` + (lit ? GLSL_FAIRY : ''),
    diffuse: /* glsl */ `
      #ifdef USE_MAP
      { vec2 dx = dFdx(vMapUv*vec2(512.,1024.)), dy = dFdy(vMapUv*vec2(512.,1024.)); float lod = max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a *= 1.+lod*.34; }
      vec4 ax = texture2D(tAux,vMapUv);
      float vari = vF.y;
      diffuseColor.rgb *= mix(vec3(.72,.86,.80),vec3(1.12,1.08,.86),vari);
      diffuseColor.rgb *= mix(.30,1.,vF.x)*mix(.55,1.25,ax.g);
      fSnow = ax.r*smoothstep(.10,.75,vF.x+vari*.35)*${snow.toFixed(2)};
      #endif`,
    normal: /* glsl */ `
      { vec3 g = normalize(vec3(vWP.x,0.,vWP.z)+1e-4); vec3 fn = inverseTransformDirection(normal,viewMatrix); if(fn.y<0.) fn = -fn;
        ${lit ? 'vec3 b = normalize(g+vec3(0.,.42,0.)); fn = normalize(mix(fn,b,.50));' : 'fn = normalize(fn+vec3(0.,.6,0.));'}
        float up = smoothstep(-.15,.55,fn.y);
        float sn = smoothstep(.10,.95,fSnow*(.5+.8*up)*(.75+.5*texture2D(uNoise,vMapUv*vec2(3.,6.)).a));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.86,.96)*uSnowTint*mix(.55,1.,vF.x), sn*.94); fSnow = sn;
        normal = normalize((viewMatrix*vec4(fn,0.)).xyz); }`,
    light: lit ? /* glsl */ `
      wl *= mix(.16,1.,vF.x)*.62;
      { float k = fairy(vG.x,vF.y,vG.y); vec3 fc = fairyCol(vF.y,vG.x,vG.y);
        float d = length(vec2((vMapUv.x-.5)*.56-vF.w,vMapUv.y-vF.z))*vG.z;
        wl += fc*k*(5.2/(1.+d*d*30.)+.9*exp(-d*2.2))*step(-5.,vF.z);
        wl += fc*k*.34*mix(1.,.55,vF.x); }` : 'wl *= mix(.35,1.,vF.x);',
    final: 'outgoingLight *= mix(1.,1.12,fSnow);',
  };
}

/** Tiny bright bulbs with a soft halo that keep their energy at any distance. */
export function bulbMaterial(tree: boolean, color = 0xffb765, gain: THREE.IUniform = { value: 1 }) {
  return shader({
    uniforms: { uPx: PX, uC: { value: new THREE.Color(color) }, uG: gain }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aL; ${tree ? '' : 'attribute vec3 aPv;'} varying vec3 vC; varying float vK; uniform float uPx, uG; uniform vec3 uC; ${GLSL_FAIRY}
      void main(){ vec3 p = position+windOffset(position); ${tree ? 'p = treeDance(p);' : 'if(abs(aPv.x)+abs(aPv.z)>.01) p = propDance(p,aPv);'} vec4 mv = viewMatrix*modelMatrix*vec4(p,1.); float z = -mv.z;
        mv.xyz *= 1.-.32/max(z,1.); gl_Position = projectionMatrix*mv;
        ${tree ? 'float k = fairy(aL.x,aL.y,aL.z)*aL.w; vC = fairyCol(aL.y,aL.x,aL.z)*k;' : 'float k = (.8+.2*sin(uTime*(1.+aL.y*2.)+aL.y*60.))*aL.w*uG; vC = (aL.z>.5?aL.z<1.5?vec3(1.,.18,.10):aL.z<2.5?vec3(.2,1.,.4):vec3(.3,.5,1.):uC)*k*uVillage; vC = mix(vC, hue(aL.y*.6+uTime*.25)*k*(.6+2.4*uBeat*step(.4,fract(aL.y*7.+floor(uTime*2.1)*.41))), uParty*.85);'}
        float s = ${tree ? '.62' : '.36'}*projectionMatrix[1][1]*450.*uPx/max(z,.2); float m = 3.4*uPx; float q = max(s,m); vK = s/q; vC *= vK*vK*.8+.2*vK; gl_PointSize = min(q,64.*uPx);
        vec3 f = applyFog(vec3(0.),(modelMatrix*vec4(p,1.)).xyz,cameraPosition); vC *= exp(-z*uFogDen*.8); if(k<.004) gl_PointSize = 0.; }`,
    fragmentShader: /* glsl */ `varying vec3 vC; varying float vK; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = length(q); if(d>1.) discard;
      float core = smoothstep(.30,.10,d), halo = pow(1.-d,2.6); gl_FragColor = vec4(vC*(core*7.5+halo*.85)+vec3(1.,.9,.7)*core*dot(vC,vec3(.3))*4.,1.); }`,
  });
}

/* ---------- small ornament shapes ---------- */
export function starGeometry(n: number, R: number, r: number, depth: number) {
  const p: number[] = [], v = (i: number) => { const a = (i / (n * 2)) * TAU, q = i % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; };
  for (let i = 0; i < n * 2; i++) { const a = v(i), b = v(i + 1); p.push(...a, 0, 0, depth, ...b, ...b, 0, 0, -depth, ...a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
}
function flakeGeometry() {
  const l: THREE.BufferGeometry[] = [], bar = (len: number, w: number, x: number, y: number, a: number, rot: number) => { const g = new THREE.BoxGeometry(w, len, w * 0.7); g.translate(0, len / 2, 0); g.rotateZ(a); g.translate(x, y, 0); g.rotateZ(rot); l.push(g); };
  for (let i = 0; i < 6; i++) { const q = (i * Math.PI) / 3; bar(1, 0.075, 0, 0, 0, q); for (const [y, s] of [[0.35, 0.3], [0.58, 0.34], [0.8, 0.18]]) { bar(s, 0.055, 0, y, 0.95, q); bar(s, 0.055, 0, y, -0.95, q); } }
  const g = mergeGeometries(l)!; g.translate(0, -1.05, 0); return g;
}
const tint = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation, k = 1) => { const q = new THREE.Color(c).multiplyScalar(k), n = g.attributes.position.count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([q.r, q.g, q.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
export function lanternGeometry() {
  const l: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation, k = 1) => l.push(tint(g.index ? g.toNonIndexed() : g, c, k)), gold = 0xc99544;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  add(box(0.7, 0.07, 0.7, 0, -1.2, 0), gold); add(box(0.6, 0.06, 0.6, 0, -0.42, 0), gold);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.05, 0.8, 0.05, x * 0.27, -0.8, z * 0.27), gold);
  const roof = new THREE.ConeGeometry(0.46, 0.34, 4); roof.rotateY(Math.PI / 4); roof.translate(0, -0.24, 0); add(roof, gold);
  const t = new THREE.TorusGeometry(0.09, 0.02, 6, 12); t.translate(0, 0, 0); add(t, gold);
  const glow = new THREE.BoxGeometry(0.46, 0.7, 0.46); glow.translate(0, -0.81, 0); add(glow, 0xffffff, 2);
  return mergeGeometries(l)!;
}
export function giftGeometry(body = 0xa81020, rib = 0xf0c060) {
  const l: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: number) => l.push(tint(g.toNonIndexed(), c));
  add(new THREE.BoxGeometry(1.5, 1.3, 1.5), body); const lid = new THREE.BoxGeometry(1.62, 0.28, 1.62); lid.translate(0, 0.62, 0); add(lid, body);
  add(new THREE.BoxGeometry(0.26, 1.36, 1.56), rib); add(new THREE.BoxGeometry(1.56, 1.36, 0.26), rib);
  const a = new THREE.BoxGeometry(0.26, 0.31, 1.67); a.translate(0, 0.62, 0); add(a, rib); const b = new THREE.BoxGeometry(1.67, 0.31, 0.26); b.translate(0, 0.62, 0); add(b, rib);
  for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(0.24, 0.07, 6, 14); t.scale(1.25, 0.8, 1.6); t.rotateZ(s * 0.5); t.translate(s * 0.28, 0.95, 0); add(t, rib); }
  return mergeGeometries(l)!;
}
export function bowGeometry() {
  const l: THREE.BufferGeometry[] = [];
  const strip = (f: (t: number) => [number, number, number], w: number, n = 18) => { const p: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const q = f(i / n); p.push(q[0], q[1], q[2] - w / 2, q[0], q[1], q[2] + w / 2); uv.push(i / n * 3, 0, i / n * 3, 1); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.rotateX(Math.PI / 2 * 0.55); l.push(g); };
  for (const s of [-1, 1]) { strip((t) => { const a = t * TAU; return [s * (0.42 - 0.42 * Math.cos(a)), 0.30 * Math.sin(a) * (0.5 + 0.5 * Math.sin(t * Math.PI)), 0]; }, 0.34); strip((t) => [s * (0.08 + 0.36 * t + 0.05 * Math.sin(t * 7)), -1.25 * t, 0.1 * Math.sin(t * 6)], 0.3); }
  const k = new THREE.SphereGeometry(0.15, 10, 8); l.push(k); return mergeGeometries(l.map((g) => { g.deleteAttribute('color'); return g; }))!;
}
