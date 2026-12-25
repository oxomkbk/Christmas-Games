import * as THREE from 'three';
import { patch, shader, U } from '../core/shared';
import { noiseTexture, sprayTextures } from '../textures/procedural';
import { Sky } from './Sky';
import { LightField } from './LightField';
import { buildTerrain } from './Terrain';
import { buildEnvs, type Envs } from './Env';
import { ChristmasTree } from './Tree';
import { TreeStar } from './Star';
import { Kit } from './Kit';
import { buildVillage } from './Village';
import { bridge, castle, cathedral, clockHands, clockTower, railway } from './Landmarks';
import { buildSquare, flames, hearthPos, hearthYaw, type Hot } from './Square';
import { Forest } from './Forest';
import { Lake } from './Lake';
import { Train } from './Train';
import { Life } from './Life';
import { Snowfall } from '../fx/Snowfall';
import { groundHeight, ROADS } from './Layout';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Everything you can see that is not a special effect. */
export class World {
  ground!: THREE.Mesh; /** odds and ends that lie about on the ground */ bits: THREE.Object3D[] = []; scene = new THREE.Scene(); sky!: Sky; tree!: ChristmasTree; star!: TreeStar; lake!: Lake; train!: Train; life!: Life; snow!: Snowfall; forest!: Forest; envs!: Envs; town!: THREE.Group;
  moon = new THREE.DirectionalLight(0xa9c2f4, 1.5); hemi = new THREE.HemisphereLight(0x5f82c8, 0x56658c, 0.55); hots: Hot[] = []; houses: { x: number; z: number; r: number }[] = []; hands!: ReturnType<typeof clockHands>; stats: Record<string, number> = {}; private noReflect: THREE.Object3D[] = [];

  async build(R: THREE.WebGLRenderer, q: { density: number; tree: number; shadow: number }, progress: (p: number, what: string) => void) {
    const S = this.scene, step = async (p: number, w: string) => { progress(p, w); await tick(); };
    U.uNoise.value = noiseTexture(); await step(0.05, 'sky'); this.sky = new Sky(); S.add(this.sky.group);
    await step(0.1, 'light'); this.envs = buildEnvs(R); const E = this.envs, tex = sprayTextures();
    await step(0.2, 'tree'); this.tree = new ChristmasTree(tex, E, q.tree); S.add(this.tree.group); this.star = new TreeStar(E); S.add(this.star.group);
    await step(0.36, 'square'); const lf = new LightField(); lf.road([[0, 0], [0, 0.1]], 90); lf.road([[-30, 34], [30, 34]], 26); for (const r of ROADS) { lf.road(r.p, r.w * 1.05); lf.road(r.p, r.w * 1.9, 'g', 0.8); } lf.road([[0, 60], [0, 60.1]], 60, 'g', 0.5);
    Kit.spray = tex; const k = new Kit(lf); k.dances = true; const info = buildSquare(k); this.hots = info.hots;
    await step(0.48, 'village'); const v = buildVillage(k, q.density); this.houses = v.placed; await step(0.6, 'landmarks'); cathedral(k); k.still = true; clockTower(k); castle(k); bridge(k, 109, 11.6, 0.06, 25, 8.4, 2.6); bridge(k, 103, 82, -0.45, 24, 4.4, 2.8); const rail = railway(k);
    const f = hearthPos; for (let i = 0; i < 9; i++) { const o = (i / 8 - 0.5) * 1.05; flames.push(f.x + Math.cos(hearthYaw) * o, f.y + 0.05, f.z - Math.sin(hearthYaw) * o, 0.55 + 0.35 * Math.sin(i * 2.3) ** 2); }
    await step(0.66, 'carousel'); this.life = new Life(k, E, U.uMoonDir.value); S.add(this.life.group); this.town = k.build(E); S.add(this.town); this.trinkets = this.town.children.filter((o) => /^(paint|cloth|gold|iron|glow)\|C/.test(o.name));
    const iron = patch(new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 1, roughness: 0.28, envMap: E.night }), { key: 'rail' }); const rm = new THREE.Mesh(rail.rail, iron); rm.receiveShadow = true; S.add(rm); this.bits.push(rm);
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.16, 0.3), patch(new THREE.MeshStandardMaterial({ color: 0x3a2b1e, roughness: 1 }), { key: 'sleeper', snow: 0.9 }), rail.sleepers.length); rail.sleepers.forEach((m, i) => sl.setMatrixAt(i, m)); sl.frustumCulled = false; sl.name = 'noreflect'; S.add(sl); this.bits.push(sl);
    { const gp = new THREE.Vector3(-12.5, 1.98, 29), g = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28), shader({ uniforms: { tCube: { value: E.equirect } }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vWP, vN2; void main(){ vec4 w = modelMatrix*vec4(position,1.); vWP = w.xyz; vN2 = normal; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 vWP, vN2; uniform samplerCube tCube; void main(){ vec3 n = normalize(vN2), v = normalize(vWP-cameraPosition); float f = pow(1.-abs(dot(n,v)),2.6); vec3 r = textureLod(tCube,reflect(v,n),0.).rgb; gl_FragColor = vec4(applyFog(r*(.25+.9*f)+vec3(.35,.42,.6)*f*.7,vWP,cameraPosition), clamp(.05+f*.85+dot(r,vec3(.05)),0.,.95)); }' })); g.position.copy(gp); g.renderOrder = 6; S.add(g); this.bits.push(g);
      const n = 160, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const f = new THREE.Points(sg, shader({ transparent: true, depthWrite: false, vertexShader: 'varying float vA; void main(){ float t = fract(position.y-uTime*(.05+.05*position.x)); float a = position.x*6.28+uTime*.25, R = .86*sqrt(position.z); vec3 q = vec3(cos(a)*R,t*1.7-.72,sin(a)*R); vA = step(length(q),.93); vec4 mv = modelViewMatrix*vec4(q,1.); gl_Position = projectionMatrix*mv; gl_PointSize = vA*clamp(16./-mv.z,1.,7.); }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord*2.-1.); if(d>1.||vA<.5) discard; gl_FragColor = vec4(vec3(1.,.93,.82),(1.-d)*.9); }' })); f.position.copy(gp); f.renderOrder = 5; f.frustumCulled = false; S.add(f); this.bits.push(f); }
    this.hands = clockHands(); S.add(this.hands.group);
    await step(0.74, 'train'); this.train = new Train(lf, E); S.add(this.train.group);
    this.footprints(); const gm = lf.bake(); this.stats.lamps = lf.count; this.stats.houses = v.count; this.stats.fairy = this.tree.lightCount; this.stats.bulbs = k.bulbs.length / 7;
    await step(0.82, 'mountains'); const ter = buildTerrain(gm, q.density < 0.6); S.add(ter.mesh); this.ground = ter.mesh;
    await step(0.9, 'forest'); this.forest = new Forest(R, tex, info.smallTrees, v.placed, q.density); S.add(this.forest.group);
    this.lake = new Lake(1024); S.add(this.lake.mesh); this.snow = new Snowfall(q.density); S.add(this.snow.group);
    const m = this.moon; m.castShadow = q.shadow > 0; m.shadow.mapSize.set(q.shadow || 512, q.shadow || 512); const c = m.shadow.camera; c.left = c.bottom = -125; c.right = c.top = 125; c.near = 20; c.far = 520; m.shadow.bias = -0.0005; m.shadow.normalBias = 0.14; m.shadow.radius = 3; S.add(m, m.target, this.hemi); this.aimMoon();
    S.traverse((o) => { if (['snow', 'drift', 'smoke', 'steam', 'dust', 'noreflect', 'spruce', 'snowflake'].includes(o.name) || /^(paint|cloth|fir|iron|ice)\|/.test(o.name) || o.userData.kind === 'ball') this.noReflect.push(o); });
    // none of these ever moves as an object (they dance in the shader), so stop working out where they are
    // and once the graphics card has the town and the mountains, the page need not keep its own copy
    for (const g of [this.town, ter.mesh]) g.traverse((o) => { const G = (o as THREE.Mesh).geometry; if (!G || !(o as THREE.Mesh).isMesh) return; if (!G.boundingSphere) G.computeBoundingSphere(); for (const q of [...Object.values(G.attributes), G.index]) if (q && (q as THREE.BufferAttribute).isBufferAttribute) (q as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { (this as { array: unknown }).array = null; } as never); });
    for (const g of [this.town, this.tree.group, this.forest.group, ter.mesh]) { g.updateMatrixWorld(true); g.traverse((o) => { o.matrixAutoUpdate = false; }); g.matrixWorldAutoUpdate = false; }
    await step(0.95, 'last');
  }
  /** Shadows come from the moon's bearing, turned and lifted a little so that roofs and drifts are modelled by it. */
  keyTurn = 0.85;
  aimMoon() { const d = U.uMoonDir.value, h = Math.hypot(d.x, d.z); const e = Math.max(Math.atan2(d.y, h), 0.6), a = Math.atan2(d.x, -d.z) + this.keyTurn; this.moon.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(250); }
  private footprints() { // a few people have wandered through the fresh snow
    const g = new THREE.CircleGeometry(1, 10); g.rotateX(-Math.PI / 2); const M: THREE.Matrix4[] = [], o = new THREE.Object3D(); const path = (p: [number, number][]) => { const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], 0, q[1]))), n = Math.round(c.getLength() / 0.62); for (let i = 0; i < n; i++) { const a = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = i % 2 ? 1 : -1; const x = a.x + t.z * 0.14 * s, z = a.z - t.x * 0.14 * s; o.position.set(x, groundHeight(x, z) + 0.035, z); o.rotation.y = Math.atan2(t.x, t.z) + s * 0.12; o.scale.set(0.085, 1, 0.17); o.updateMatrix(); M.push(o.matrix.clone()); } };
    path([[-3, 48], [-9, 44], [-12, 41], [-15, 39.4]]); path([[2, 47], [6, 43.8], [12, 41], [14, 40]]); path([[-15, 39.6], [-13, 34], [-12.6, 30.6]]); path([[-47, 38], [-38, 37], [-30, 33]]); path([[46, 30], [40, 34], [38.4, 35.6]]); path([[124, 16], [138, 42], [150, 66], [160, 88]]); path([[126, 17], [139.5, 41], [151, 65], [161, 87]]); path([[4, 46], [9, 41.5], [20, 37], [27, 32.4]]);
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), M.length); M.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; m.renderOrder = 1; this.scene.add(m); this.bits.push(m);
  }
  update(dt: number, t: number, cam: THREE.PerspectiveCamera, R: THREE.WebGLRenderer) {
    U.uTime.value = t; this.sky.update(dt, R); this.star.update(t, cam); this.train.update(dt, t); this.life.update(dt, t, cam); this.snow.update(dt, U.uWind.value); this.hands.update();
  }
  /** Decide what is worth drawing from here. Call it just before the picture is taken. */
  detail(cam: THREE.PerspectiveCamera, full: boolean) { this.tree.detail(cam.position, full); this.forest.detail(cam, full); const p = cam.position, near = full || Math.hypot(p.x, p.y, p.z) < 135; if (near !== this.fine) { this.fine = near; for (const m of this.trinkets) m.visible = near; } }
  private fine = true; private trinkets: THREE.Object3D[] = [];
  reflect(R: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, force = false) { this.lake.render(R, this.scene, cam, this.noReflect, force); }
}
