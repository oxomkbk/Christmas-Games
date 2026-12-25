import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patch, shader } from '../core/shared';
import { clamp, fbm, lerp, Rng, smooth, TAU } from '../core/rng';
import { foliagePatch } from './Tree';
import { addCollider, CASTLE, GARDEN, groundHeight, roadDist, TRACK, waterSdf } from './Layout';

const NEAR = 64;

/** A 1 m tall snow-laden spruce built from needle sprays. */
function spruce(seed: number, tiers: number, dense: number) {
  const r = new Rng(seed), parts: THREE.BufferGeometry[] = [], lean = r.range(-0.02, 0.02), fat = r.range(0.19, 0.25);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = lerp(0.10, 0.93, Math.pow(t, 0.93)), R = fat * Math.pow(1 - t, 0.8) + 0.018, n = Math.max(3, Math.round(lerp(dense, 3.4, t)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + i * 2.4 + r.range(-0.25, 0.25), L = R * r.range(0.82, 1.2), g = new THREE.PlaneGeometry(1, 1, 2, 2), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
      const pitch = lerp(-0.42, 0.45, t * t) + r.range(-0.14, 0.14), w = L * r.range(0.62, 0.86) + 0.016;
      for (let q = 0; q < p.count; q++) { const u = uv.getX(q) - 0.5, v = uv.getY(q), d = v * L * 1.12; p.setXYZ(q, u * w, y + d * Math.sin(pitch) - v * v * L * 0.42 - Math.abs(u) * w * 0.62, d * Math.cos(pitch)); }
      g.rotateY(a); const ao = new Float32Array(p.count * 2), s = r.next(); for (let q = 0; q < p.count; q++) { ao[q * 2] = 0.22 + 0.78 * uv.getY(q); ao[q * 2 + 1] = s; p.setX(q, p.getX(q) + p.getY(q) * lean); } g.setAttribute('aAO', new THREE.BufferAttribute(ao, 2)); g.computeVertexNormals(); parts.push(g);
    }
  }
  return mergeGeometries(parts)!;
}

export class Forest {
  group = new THREE.Group(); near: THREE.InstancedMesh[] = []; far!: THREE.InstancedMesh; private farCount = 0;
  constructor(renderer: THREE.WebGLRenderer, tex: { map: THREE.Texture; aux: THREE.Texture }, small: { x: number; z: number; h: number }[], houses: { x: number; z: number; r: number }[], q: number) {
    const r = new Rng(404), geos = [spruce(1, 15, 10), spruce(2, 17, 9), spruce(3, 13, 11)];
    const mat = patch(new THREE.MeshStandardMaterial({ map: tex.map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, alphaToCoverage: true }), { ...foliagePatch(tex.aux, false, 1.75), diffuse: foliagePatch(tex.aux, false, 1.75).diffuse + '\n{ float fd = distance(cameraPosition.xz,vWP.xz); diffuseColor.a *= smoothstep(NEARD+4.,NEARD-8.,fd); }', fragmentPars: `#define NEARD ${NEAR.toFixed(1)}\n` + foliagePatch(tex.aux, false, 1.75).fragmentPars });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.map, alphaTest: 0.4 });
    const N: THREE.Matrix4[][] = [[], [], []], F: number[] = [], up = new THREE.Vector3(0, 1, 0);
    const add = (l: THREE.Matrix4[], x: number, z: number, h: number, fat = 1) => l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundHeight(x, z) - 0.06 * h, z), new THREE.Quaternion().setFromAxisAngle(up, r.next() * TAU), new THREE.Vector3(h * fat, h * 1.06, h * fat)));
    for (const s of small) add(N[r.int(0, 2)], s.x, s.z, s.h * 1.04, 1.18);
    const track = TRACK.getSpacedPoints(300), clear = (x: number, z: number, R: number) => {
      if (waterSdf(x, z) < R + 1 || roadDist(x, z) < R + 1.4) return false; const d = Math.hypot(x, z); if (d < 64) return false; if (Math.hypot(x - GARDEN.x, z - GARDEN.z) < 12) return false;
      if (d < 440) for (const h of houses) if ((h.x - x) ** 2 + (h.z - z) ** 2 < (h.r + R) ** 2) return false; if (d > 120 && d < 240) for (const p of track) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 49) return false; return true;
    };
    const nearMax = Math.round(780 * q); let guard = 0, cnt = 0;
    while (cnt < nearMax && guard++ < 9000) { const a = r.next() * TAU, d = 64 + 216 * Math.pow(r.next(), 0.62), x = Math.sin(a) * d, z = Math.cos(a) * d; const den = 0.18 + 1.1 * smooth(120, 215, d) + fbm(x * 0.02, z * 0.02, 3); if (r.next() > den || !clear(x, z, 1.8)) continue; const h = r.range(5.5, 13) * (0.8 + 0.4 * smooth(90, 220, d)); add(N[r.int(0, 2)], x, z, h, r.range(0.9, 1.15)); if (d < 230) addCollider(x, z, 0.8, h); cnt++; }
    geos.forEach((g, i) => { const m = new THREE.InstancedMesh(g, mat, N[i].length); N[i].forEach((q2, k) => m.setMatrixAt(k, q2)); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.frustumCulled = false; m.name = 'spruce'; this.near.push(m); this.group.add(m); });

    // distant forest: impostors photographed from the real trees above
    const W = 256, H = 512, rt = new THREE.WebGLRenderTarget(W * 3, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.29, 0.29, 1.08, -0.02, -2, 4);
    const im = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: tex.map }, a: { value: tex.aux } }, vertexShader: 'attribute vec2 aAO; varying vec2 v,o; varying float d; void main(){ v=uv; o=aAO; d=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v,o; varying float d; uniform sampler2D m,a; void main(){ vec4 c=texture2D(m,v); if(c.a<.4) discard; vec4 x=texture2D(a,v); float s=smoothstep(.08,.55,x.r*1.75*(.5+o.x)); float k=(.35+.65*o.x)*(.62+.38*smoothstep(-.25,.2,d)); gl_FragColor=vec4(mix(.18,1.,s)*k, s, k, 1.); }' });
    const old = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.autoClear = false;
    geos.forEach((g, i) => { const m = new THREE.Mesh(g, im); sc.add(m); rt.viewport.set(i * W, 0, W, H); renderer.setRenderTarget(rt); renderer.clearDepth(); renderer.render(sc, cam); sc.remove(m); }); rt.viewport.set(0, 0, W * 3, H); renderer.autoClear = true; renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); im.dispose();
    const total = Math.round(15000 * q); guard = 0;
    while (F.length / 4 < total && guard++ < total * 5) {
      const a = r.next() * TAU, d = 225 + 1150 * Math.pow(r.next(), 1.35), x = Math.sin(a) * d, z = -Math.cos(a) * d; const den = 0.42 + 1.35 * fbm(x * 0.0065 + 3, z * 0.0065, 4); if (r.next() > den * (1 - 0.5 * smooth(700, 1375, d))) continue; if (d < 300 && !clear(x, z, 2)) continue; if (d < 440 && !clear(x, z, 2)) continue;
      if (Math.hypot(x - CASTLE.x, z - CASTLE.y) < 42) continue; const y = groundHeight(x, z); if (y > 175 + 40 * r.next()) continue; F.push(x, y - 0.4, z, r.range(8, 17) * (1 + 0.25 * smooth(400, 1100, d)));
    }
    const n = (this.farCount = F.length / 4), g = new THREE.PlaneGeometry(0.58, 1.1); g.translate(0, 0.53, 0); const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.uv = g.attributes.uv; ig.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(F), 4)); ig.instanceCount = n;
    const card = (mid: boolean) => shader({
      defines: mid ? { MID: 1 } : {},
      uniforms: { tI: { value: rt.texture } }, alphaToCoverage: true, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 aP; varying vec2 vUv; varying vec3 vWP; varying vec3 vN; varying float vS; void main(){ float s = fract(aP.x*.137+aP.z*.311); vS = s; vec3 to = normalize(vec3(cameraPosition.x-aP.x,0.,cameraPosition.z-aP.z)); vec3 rt = vec3(to.z,0.,-to.x); float fl = s>.5?1.:-1.;
        vec3 p = aP.xyz+rt*position.x*aP.w*fl+vec3(0.,position.y*aP.w,0.); vN = normalize(to*.65+rt*position.x*2.6*fl+vec3(0.,.45,0.)); vWP = p; vUv = vec2((floor(fract(s*7.31)*3.)+uv.x)/3.,uv.y); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vWP; varying vec3 vN; varying float vS; uniform sampler2D tI; void main(){ vec4 t = texture2D(tI,vUv); vec2 dx = dFdx(vUv*vec2(768.,512.)), dy = dFdy(vUv*vec2(768.,512.)); float lod = max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a = t.a*(1.+lod*.30); 
        #ifdef MID
        a *= smoothstep(${(NEAR - 12).toFixed(1)},${NEAR.toFixed(1)},distance(cameraPosition.xz,vWP.xz));
        #endif
        a = clamp((a-.42)/max(fwidth(a),1e-3)+.5,0.,1.); if(a<.02) discard; t.rgb /= max(t.a,.05);
        vec3 alb = mix(vec3(.030,.055,.048)*(.7+.6*vS),vec3(.62,.70,.84)*uSnowTint,clamp(t.g*1.6+.10,0.,1.)*.92)*(.35+.75*t.b); vec3 n = normalize(vN); vec3 l = uMoonCol*(.24+1.0*max(dot(n,normalize(uMoonDir+vec3(0.,.25,0.))),0.))+(uFogCol*1.4+vec3(.012,.02,.045))*(.6+.4*n.y)+worldLight(vWP,n); gl_FragColor = vec4(applyFog(alb*l,vWP,cameraPosition),a); }`,
    });
    const fm = card(false); this.far = new THREE.InstancedMesh(ig, fm, n) as THREE.InstancedMesh; const fmesh = new THREE.Mesh(ig, fm); fmesh.frustumCulled = false; fmesh.name = 'far-forest'; fmesh.renderOrder = 7; this.group.add(fmesh);
    // the same trees again as cards, for when they are too far off to deserve every needle
    const all = N.flatMap((l, k) => l.map((m, i) => ({ m, k, i, x: m.elements[12], y: m.elements[13], z: m.elements[14], h: m.elements[5] / 1.06 }))), mb = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 4), 4); mb.setUsage(THREE.DynamicDrawUsage); const mg = new THREE.InstancedBufferGeometry(); mg.index = g.index; mg.attributes.position = g.attributes.position; mg.attributes.uv = g.attributes.uv; mg.setAttribute('aP', mb); mg.instanceCount = 0; const mm = new THREE.Mesh(mg, card(true)); mm.frustumCulled = false; mm.name = 'mid-forest'; mm.renderOrder = 7; this.group.add(mm); this.near.forEach((m) => m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)); let dens = 1, was = false; const at = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), d0 = new THREE.Vector3();
    this.detail = (cam, full) => {
      cam.getWorldDirection(dir); if (!full && !was && at.distanceToSquared(cam.position) < 4 && dir.dot(d0) > 0.995) return; was = full; at.copy(cam.position); d0.copy(dir); const c = [0, 0, 0]; let w = 0; const L = N.map((l, k) => Math.max(small.length, Math.round(l.length * clamp(dens))));
      for (const t of all) { if (t.i >= L[t.k]) continue; const dx = t.x - at.x, dy = t.y + t.h * 0.5 - at.y, dz = t.z - at.z, d2 = dx * dx + dz * dz; if (!full && dx * dir.x + dy * dir.y + dz * dir.z < -t.h - 4) continue; if (full || d2 < (NEAR + 5) ** 2) this.near[t.k].instanceMatrix.array.set(t.m.elements, c[t.k]++ * 16); if (d2 > (NEAR - 13) ** 2) (mb.array as Float32Array).set([t.x, t.y, t.z, t.h], w++ * 4); }
      this.near.forEach((m, k) => { m.count = c[k]; m.visible = c[k] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c[k] * 16); m.instanceMatrix.needsUpdate = true; }); mg.instanceCount = w; mb.clearUpdateRanges(); mb.addUpdateRange(0, w * 4); mb.needsUpdate = true;
    }; this.setDensity = (d) => { ig.instanceCount = Math.round(this.farCount * clamp(d)); dens = d; at.x = 1e9; };
  }
  setDensity: (d: number) => void = () => {};
  /** Sort the near trees by distance; `full` while the moon's shadows are being drawn. */
  detail: (cam: THREE.PerspectiveCamera, full: boolean) => void = () => {};
}
