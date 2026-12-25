import * as THREE from 'three';
import { PX } from '../world/Sky';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
const mat = (fs: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, unknown> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false });
const u = <T,>(value: T) => ({ value });

/** HDR scene -> contact AO -> bloom -> light shafts -> depth of field -> film grade. */
export class Pipeline {
  scene!: THREE.WebGLRenderTarget; private aoRT!: THREE.WebGLRenderTarget; private aoB!: THREE.WebGLRenderTarget; private rays!: THREE.WebGLRenderTarget; private dofRT!: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private snap!: THREE.WebGLRenderTarget; private snapB!: THREE.WebGLRenderTarget; private blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private qs = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  samples = 4; ao = true; levels = 6; width = 2; height = 2; private dissolveT = 1; private dissolveD = 1;
  grade = {
    exposure: u(1), bloom: u(0.16), rays: u(0), star: u(new THREE.Vector3(0.5, 0.9, 0)), flare: u(0),
    lift: u(new THREE.Color(0, 0, 0)), gamma: u(new THREE.Color(1, 1, 1)), gain: u(new THREE.Color(1, 1, 1)), sat: u(1.06), vignette: u(0.34), contrast: u(1.04), veil: u(0),
  };
  /** Music-video tricks: lens split, speed zoom, flash, kaleidoscope, colour wash. */
  fx = { uCA: u(0), uZoom: u(0), uFlash: u(0), uFlashC: u(new THREE.Color(1, 0.94, 0.85)), uKal: u(0), uKalR: u(0), uFever: u(0), uBar: u(0) };
  overlay: ((R: THREE.WebGLRenderer) => void) | null = null;
  dof = { focus: u(60), strength: u(0) };
  private mDown = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first, th;
    vec3 s(vec2 o){ vec3 c = texture2D(t,vUv+o*px).rgb; if(first>.5){ if(any(isnan(c))||any(isinf(c))) c = vec3(0.); c = clamp(c,vec3(0.),vec3(24.)); float l = max(c.r,max(c.g,c.b)); c *= smoothstep(th*.5,th*1.6,l); c /= 1.+l*.10; } return c; }
    void main(){ vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2));
      vec3 j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
      gl_FragColor = vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.); }`, { t: u(null), px: u(new THREE.Vector2()), first: u(0), th: u(0.9) });
  private mUp = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; uniform float w;
    void main(){ vec3 c = texture2D(t,vUv).rgb*4.; c += (texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;
      c += texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;
      gl_FragColor = vec4(texture2D(b,vUv).rgb+c/16.*w,1.); }`, { t: u(null), b: u(null), px: u(new THREE.Vector2()), w: u(0.85) });
  private mAO = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D tD; uniform mat4 iP; uniform mat4 P; uniform vec2 px;
    vec3 vp(vec2 q){ float d = texture2D(tD,q).r; vec4 v = iP*vec4(vec3(q,d)*2.-1.,1.); return v.xyz/v.w; }
    void main(){ vec3 p = vp(vUv); float z = -p.z; if(z>140.){ gl_FragColor = vec4(1.); return; }
      vec3 a = vp(vUv+vec2(px.x,0.))-p, a2 = p-vp(vUv-vec2(px.x,0.)), b = vp(vUv+vec2(0.,px.y))-p, b2 = p-vp(vUv-vec2(0.,px.y));
      vec3 n = cross(abs(a.z)<abs(a2.z)?a:a2, abs(b.z)<abs(b2.z)?b:b2); n *= inversesqrt(dot(n,n)+1e-12);
      float r = .5+z*.012, o = 0.; float ph = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
      vec2 sc = vec2(P[0][0],P[1][1])*.5*r/z; 
      for(int i=0;i<11;i++){ float k = (float(i)+.6)/11., an = ph+float(i)*2.39996; vec3 s = vp(vUv+vec2(cos(an),sin(an))*sc*k)-p; float l = length(s); o += max(0.,dot(n,s)/(l+.001)-.12)*smoothstep(r*1.7,0.,l); }
      float ao = o>=0. ? clamp(1.-o*.21,0.,1.) : 1.; gl_FragColor = vec4(vec3(mix(ao*ao,1.,smoothstep(70.,140.,z))),1.); }`, { tD: u(null), iP: u(new THREE.Matrix4()), P: u(new THREE.Matrix4()), px: u(new THREE.Vector2()) });
  private mBlur = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float s=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++) s += texture2D(t,vUv+(vec2(x,y)+.5)*px).r; gl_FragColor=vec4(vec3(s/16.),1.); }`, { t: u(null), px: u(new THREE.Vector2()) });
  private mRays = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy-vUv)*.86/22.; vec2 q = vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058)))); vec3 c = vec3(0.); float w = 1.;
      for(int i=0;i<22;i++){ float m = smoothstep(.30,.0,length((q-s.xy)*vec2(1.6,1.))); c += min(texture2D(t,q).rgb,vec3(5.))*w*m; w *= .94; q += d; } gl_FragColor = vec4(c/22.,1.); }`, { t: u(null), s: this.grade.star });
  private mDof = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D t, tD; uniform float focus, strength, near, far, asp;
    float lz(vec2 q){ float d = texture2D(tD,q).r*2.-1.; return 2.*near*far/(far+near-d*(far-near)); }
    float coc(float z){ return clamp(strength*abs(z-focus)/max(z,.3),0.,1.)*.014; }
    void main(){ float z = lz(vUv), c0 = coc(z); vec3 s = texture2D(t,vUv).rgb; float w = 1.; float ph = fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058))))*6.283;
      for(int i=1;i<44;i++){ float r = sqrt(float(i)/44.)*.014, a = ph+float(i)*2.39996; vec2 q = vUv+vec2(cos(a),sin(a)*asp)*r; float zz = lz(q), c = coc(zz); if(zz>z) c = min(c,c0*1.6); float m = smoothstep(r-.0012,r+.0012,c); vec3 k = texture2D(t,q).rgb; k = min(k,vec3(14.)); s += k*m; w += m; }
      gl_FragColor = vec4(s/w,1.); }`, { t: u(null), tD: u(null), focus: this.dof.focus, strength: this.dof.strength, near: u(0.1), far: u(6000), asp: u(1.7) });
  private mFinal = mat(/* glsl */ `varying vec2 vUv; uniform sampler2D t, tB, tAO, tR, tPrev; uniform float exposure, bloom, rays, flare, sat, vignette, contrast, veil, time, mixPrev, useAO, asp; uniform vec3 lift, gamma, gain, star, uFlashC; uniform vec2 px; uniform float sharp; vec3 T(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } bool bad(vec3 c){ return any(isnan(c))||any(isinf(c)); }
    uniform float uCA, uZoom, uFlash, uKal, uKalR, uFever, uBar;
    vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; v = a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float disc(vec2 p, vec2 c, float r, float s){ return smoothstep(r,r-s,length((p-c)*vec2(asp,1.))); }
    void main(){
      vec2 uv = vUv;
      if(uKal>.5){ vec2 q = (uv-.5)*vec2(asp,1.); float r = length(q), a = atan(q.y,q.x)+uKalR, n = 1.0472; a = abs(mod(a,n)-n*.5)-uKalR*.6+1.2; q = r*vec2(cos(a),sin(a)); uv = q/vec2(asp,1.)+vec2(.5,.52); uv = 1.-abs(1.-abs(uv)); }
      vec3 c = texture2D(t,uv).rgb, n0 = texture2D(t,uv+vec2(px.x,0.)).rgb, n1 = texture2D(t,uv-vec2(px.x,0.)).rgb, n2 = texture2D(t,uv+vec2(0.,px.y)).rgb, n3 = texture2D(t,uv-vec2(0.,px.y)).rgb;
      if(bad(n0)) n0 = vec3(0.); if(bad(n1)) n1 = n0; if(bad(n2)) n2 = n0; if(bad(n3)) n3 = n2; if(bad(c)) c = (n0+n1+n2+n3)*.25; // a broken pixel borrows from its neighbours instead of going black
      { vec3 a0 = T(n0), a1 = T(n1), a2 = T(n2), a3 = T(n3), m = T(max(c,0.)), lo = min(m,min(min(a0,a1),min(a2,a3))), hi = max(m,max(max(a0,a1),max(a2,a3))); vec3 w = sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*-mix(.05,.19,sharp); m = clamp((m+(a0+a1+a2+a3)*w)/(1.+4.*w),lo*.85,min(hi*1.12,.995)); c = m/(1.-min(max(m.r,max(m.g,m.b)),.996)); }
      if(uCA>.0002){ vec2 d = (uv-.5)*uCA; float r2 = texture2D(t,uv+d).r, b2 = texture2D(t,uv-d).b; if(r2>=0.&&r2<100.) c.r = r2; if(b2>=0.&&b2<100.) c.b = b2; }
      if(uZoom>.002){ vec3 z = vec3(0.); float j = h(gl_FragCoord.xy); for(int i=0;i<9;i++){ vec3 k = texture2D(t,mix(uv,vec2(.5),uZoom*(float(i)+j)/9.)).rgb; if(!any(isnan(k))) z += min(k,vec3(12.)); } c = mix(c,z/9.,smoothstep(.04,.42,length(uv-.5))*min(1.,uZoom*9.)); }
      float l = dot(c,vec3(.3,.6,.1));
      if(useAO>.5) c *= mix(texture2D(tAO,uv).r,1.,smoothstep(.25,1.,l));
      c += texture2D(tB,uv).rgb*bloom;
      c += texture2D(tR,uv).rgb*rays*vec3(1.,.80,.48);
      if(flare>.001){ vec2 s = star.xy, d = vec2(.5)-s; vec3 f = vec3(0.);
        f += vec3(1.,.62,.28)*disc(vUv,s+d*.55,.030,.028)*.16+vec3(.4,.8,1.)*disc(vUv,s+d*1.25,.055,.012)*.045+vec3(1.,.75,.4)*disc(vUv,s+d*1.62,.085,.01)*.035+vec3(.8,.5,1.)*disc(vUv,s+d*2.05,.022,.02)*.09;
        vec2 q = (vUv-s)*vec2(asp,1.); f += vec3(1.,.78,.48)*(exp(-abs(q.y)*150.)*exp(-abs(q.x)*4.6)*.5);
        f += vec3(1.,.6,.3)*smoothstep(.012,.0,abs(length(q)-.24))*.022;
        c += f*flare; }
      c *= exposure;
      float v = length((vUv-.5)*vec2(mix(1.,asp,.35),1.)); c *= 1.-vignette*smoothstep(.28,.95,v);
      if(uFever>.002){ float a = atan(vUv.y-.5,vUv.x-.5)*.159+time*.25; c += uFlashC*smoothstep(.42,1.,v)*uFever*.30; c *= 1.+uFever*.10; }
      c = c*gain; c = mix(vec3(dot(c,vec3(.25,.65,.1))),c,sat); c = max(c,0.);
      c = aces(c*1.35);
      c = pow(c,vec3(1.)/gamma); c = pow(max(c,0.),vec3(1./2.2)); c = (c-.42)*contrast+.42; c = c+lift*(1.-c); c = clamp(c,0.,1.);
      c = mix(c,uFlashC,clamp(uFlash,0.,.92)); c *= 1.-step(.5-abs(vUv.y-.5),uBar);
      c = mix(c,vec3(.02,.035,.08),veil);
      c += (h(gl_FragCoord.xy+fract(time)*91.)-.5)*.016*(1.-c*.6);
      if(mixPrev<.999) c = mix(texture2D(tPrev,vUv).rgb,c,mixPrev);
      gl_FragColor = vec4(c,1.); }`, { ...this.grade, ...this.fx, t: u(null), tB: u(null), tAO: u(null), tR: u(null), tPrev: u(null), time: u(0), mixPrev: u(1), sharp: u(0.35), useAO: u(1), asp: u(1.7), px: u(new THREE.Vector2()) });

  constructor(public renderer: THREE.WebGLRenderer) { this.quad.frustumCulled = false; this.qs.add(this.quad); }

  /** The scene is worked out at w x h and sharpened up to the canvas, W x H, so the picture can get lighter without going soft. */
  resize(w: number, h: number, W = w, H = h) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); this.dispose(); this.width = w; this.height = h; this.mFinal.uniforms.sharp.value = Math.min(1, 0.35 + 0.9 * Math.max(0, W / w - 1));
    const mk = (a: number, b: number, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.scene = mk(w, h, { depthBuffer: true, samples: this.samples });
    this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.aoRT = mk(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.aoB = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.rays = mk(w / 4, h / 4); this.dofRT = mk(w, h); this.snap = mk(W, H, { type: THREE.UnsignedByteType }); this.snapB = mk(W, H, { type: THREE.UnsignedByteType }); this.dissolveT = 1; this.blank.needsUpdate = true; this.mFinal.uniforms.tPrev.value = this.blank; this.mFinal.uniforms.t.value = null;
    let a = w, b = h; for (let i = 0; i < this.levels; i++) { a /= 2; b /= 2; if (Math.min(a, b) < 4) break; this.down.push(mk(a, b)); this.up.push(mk(a, b)); }
    PX.value = h / 900;
  }
  /** Draw every step once at postage-stamp size, so that none is compiled in front of an audience. */
  warm() { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); for (const m of [this.mDown, this.mUp, this.mAO, this.mBlur, this.mRays, this.mDof, this.mFinal]) this.pass(m, t); this.renderer.setRenderTarget(null); t.dispose(); }
  dispose() { [this.scene, this.aoRT, this.aoB, this.rays, this.dofRT, this.snap, this.snapB, ...this.down, ...this.up].forEach((r) => { r?.depthTexture?.dispose(); r?.dispose(); }); this.down = []; this.up = []; }
  private pass(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(t); this.renderer.render(this.qs, this.cam); }

  /** Hold the current picture and melt into whatever is rendered next. */
  dissolve(seconds = 1.4) {
    if (!this.mFinal.uniforms.t.value) return;               // nothing has been drawn yet
    if (this.dissolveT >= 1) this.mFinal.uniforms.tPrev.value = this.blank;
    this.pass(this.mFinal, this.snapB); [this.snap, this.snapB] = [this.snapB, this.snap]; // never read the target being written
    this.mFinal.uniforms.tPrev.value = this.snap.texture; this.dissolveT = 0; this.dissolveD = seconds;
  }
  settle() { this.dissolveT = 1; }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number, time: number) {
    const R = this.renderer;
    R.setRenderTarget(this.scene); R.clear(); R.render(scene, camera);
    let src = this.scene.texture;
    if (this.ao) {
      const U = this.mAO.uniforms; U.tD.value = this.scene.depthTexture; U.iP.value.copy(camera.projectionMatrixInverse); U.P.value.copy(camera.projectionMatrix); U.px.value.set(1 / this.width, 1 / this.height);
      this.pass(this.mAO, this.aoRT); this.mBlur.uniforms.t.value = this.aoRT.texture; this.mBlur.uniforms.px.value.set(2 / this.width, 2 / this.height); this.pass(this.mBlur, this.aoB);
    }
    if (this.dof.strength.value > 0.01) {
      const U = this.mDof.uniforms; U.t.value = src; U.tD.value = this.scene.depthTexture; U.near.value = camera.near; U.far.value = camera.far; U.asp.value = this.width / this.height;
      this.pass(this.mDof, this.dofRT); src = this.dofRT.texture;
    }
    let t = src, w = this.width, h = this.height;
    for (let i = 0; i < this.down.length; i++) { const U = this.mDown.uniforms; U.t.value = t; U.px.value.set(1 / w, 1 / h); U.first.value = i ? 0 : 1; this.pass(this.mDown, this.down[i]); t = this.down[i].texture; w = this.down[i].width; h = this.down[i].height; }
    let acc = this.down[this.down.length - 1].texture;
    for (let i = this.down.length - 2; i >= 0; i--) { const U = this.mUp.uniforms; U.t.value = acc; U.b.value = this.down[i].texture; U.px.value.set(1 / this.down[i + 1].width, 1 / this.down[i + 1].height); this.pass(this.mUp, this.up[i]); acc = this.up[i].texture; }
    const F = this.mFinal.uniforms;
    if (this.grade.rays.value > 0.01 && this.grade.star.value.z > 0) { this.mRays.uniforms.t.value = this.down[1].texture; this.pass(this.mRays, this.rays); F.tR.value = this.rays.texture; } else { F.tR.value = this.rays.texture; if (this.grade.rays.value > 0.01) { R.setRenderTarget(this.rays); R.clear(); } }
    this.dissolveT = Math.min(1, this.dissolveT + dt / this.dissolveD);
    const k = this.dissolveT; F.mixPrev.value = k * k * (3 - 2 * k);
    F.t.value = src; F.tB.value = acc; F.tAO.value = this.aoB.texture;  F.useAO.value = this.ao ? 1 : 0; F.time.value = time; F.asp.value = this.width / this.height; F.px.value.set(1 / this.width, 1 / this.height);
    this.pass(this.mFinal, null); this.overlay?.(R);
  }
}
