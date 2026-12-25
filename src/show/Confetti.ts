import * as THREE from 'three';
import { Rng, TAU } from '../core/rng';
import { shader } from '../core/shared';

const PAL = [[1, 0.16, 0.24], [1, 0.82, 0.2], [0.2, 0.85, 1], [1, 0.95, 0.86], [0.25, 0.95, 0.45], [1, 0.4, 0.75], [0.6, 0.4, 1]];
/** Real paper: thousands of tumbling, glinting scraps with drag and flutter, all solved on the GPU. */
export class Confetti {
  mesh: THREE.Mesh; private A: THREE.InstancedBufferAttribute[] = []; private i = 0; private r = new Rng(77); private end = -1; private lo = 1e9; private hi = -1; private wrap = false; time = 0;
  constructor(private N = 8000) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.32, 0, 0.5, -0.32, 0, -0.5, 0.32, 0, 0.5, 0.32, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    for (const n of ['aP', 'aV', 'aC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); this.A.push(a); } for (let i = 0; i < N; i++) this.A[0].setW(i, -999); g.instanceCount = N;
    this.mesh = new THREE.Mesh(g, shader({ side: THREE.DoubleSide, vertexShader: /* glsl */ `attribute vec4 aP, aV, aC; varying vec3 vC, vWP; varying float vF;
      void main(){ float t = uTime-aP.w; if(t<0.||t>aV.w){ gl_Position = vec4(3.); return; } float s = hash11(float(gl_InstanceID)*.713), s2 = fract(s*17.3); float k = 1.7+s; float A = (1.-exp(-k*t))/k;
        float fall = 2.3+1.4*s2; vec3 c = aP.xyz+aV.xyz*A-vec3(0.,fall*(t-A),0.); c.x += sin(t*(1.6+s*1.8)+s*40.)*(.3+t*.16)+uWind*t*.35; c.z += cos(t*(1.4+s2*2.)+s2*40.)*(.3+t*.16); c.y = max(c.y,-.28+s*.05); float gr = step(c.y,-.2);
        float w = t*(4.+7.*s)*(1.-gr)+s*20.; float a = w, b = w*.63+s2*6.28; vec3 X = vec3(cos(b),sin(a)*sin(b),-cos(a)*sin(b)), Y = vec3(0.,cos(a),sin(a)); if(gr>.5){ X = vec3(cos(b),0.,sin(b)); Y = vec3(-sin(b),0.02,cos(b)); }
        float z = aC.w*smoothstep(0.,.08,t)*smoothstep(aV.w,aV.w-.7,t); vec3 p = c+(X*position.x+Y*position.y)*z; vWP = p; vec3 n = normalize(cross(X,Y)); vec3 v = normalize(cameraPosition-p); if(dot(n,v)<0.) n = -n;
        vF = pow(max(dot(reflect(-v,n),normalize(vec3(.3,.8,.4))),0.),10.); vec3 l = worldLight(p,n)*.34+uMoonCol*.35+vec3(.16,.15,.2); vC = aC.rgb*l*1.25+aC.rgb*.16+vec3(1.,.95,.85)*vF*2.2; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'varying vec3 vC, vWP; varying float vF; void main(){ gl_FragColor = vec4(applyFog(max(vC,0.),vWP,cameraPosition),1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.name = 'noreflect'; this.mesh.visible = false;
  }
  private put(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, col?: number[]) { const i = this.i++ % this.N, a = this.A, c = col ?? this.r.pick(PAL); a[0].setXYZW(i, x, y, z, this.time); a[1].setXYZW(i, vx, vy, vz, life); a[2].setXYZW(i, c[0], c[1], c[2], size); if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.end = Math.max(this.end, this.time + life); }
  /** A cannon: paper shot along `dir`. */
  shoot(p: THREE.Vector3, dir: THREE.Vector3, n = 260, speed = 46, size = 0.42, cone = 0.28) { const r = this.r; n = Math.round((n * this.N) / 8000); for (let i = 0; i < n; i++) { const s = speed * r.range(0.35, 1.1); this.put(p.x, p.y, p.z, (dir.x + r.gauss() * cone) * s, (dir.y + r.gauss() * cone) * s, (dir.z + r.gauss() * cone) * s, r.range(4.5, 7.5), size * r.range(0.6, 1.3)); } }
  /** Bang in mid-air. */
  pop(p: THREE.Vector3, n = 120, speed = 16, size = 0.34, col?: number[]) { const r = this.r; n = Math.round((n * this.N) / 8000); for (let i = 0; i < n; i++) { const z = r.range(-1, 1), a = r.next() * TAU, q = Math.sqrt(1 - z * z), s = speed * r.range(0.3, 1.1); this.put(p.x, p.y, p.z, Math.cos(a) * q * s, z * s + speed * 0.25, Math.sin(a) * q * s, r.range(3, 5.5), size * r.range(0.6, 1.3), r.chance(0.55) ? col : undefined); } }
  /** Steady shower in front of the lens. */
  rain(cam: THREE.Camera, dt: number, rate = 420) { const r = this.r, f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(), s = new THREE.Vector3(-f.z, 0, f.x); let n = dt * rate * (this.N / 8000); n = Math.floor(n) + (r.next() < n % 1 ? 1 : 0); for (let i = 0; i < n; i++) { const d = r.range(9, 62), w = r.range(-0.75, 0.75) * d; this.put(cam.position.x + f.x * d + s.x * w, cam.position.y + r.range(0.25, 0.6) * d + 3, cam.position.z + f.z * d + s.z * w, r.gauss() * 2, -2, r.gauss() * 2, r.range(5, 8), 0.3 * r.range(0.7, 1.3)); } }
  update(t: number) { this.time = t; this.mesh.visible = t < this.end; if (this.hi >= 0) { for (const a of this.A) { a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; } }
}
