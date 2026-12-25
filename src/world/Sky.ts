import * as THREE from 'three';
import { shader, U } from '../core/shared';
import { Rng } from '../core/rng';

/** Night sky: gradient, stars, Milky Way, moon, clouds and ray-marched aurora curtains. */
export class Sky {
  group = new THREE.Group();
  u = {
    uZenith: { value: new THREE.Color(0x040a1c) }, uMid: { value: new THREE.Color(0x0c1c3e) },
    uAur: { value: 1.05 }, uAurA: { value: new THREE.Color(0x35f0a0) }, uAurB: { value: new THREE.Color(0x2fb8ff) }, uAurC: { value: new THREE.Color(0x9a62ff) },
    uCloud: { value: 0.5 }, uStars: { value: 1 }, uMilky: { value: 1 }, uMoonAmt: { value: 1 }, uSun: { value: 0 }, uSunCol: { value: new THREE.Color(0xffa050) },
    uMoonAt: { value: new THREE.Vector3() }, uDome: { value: null as THREE.Texture | null }, uSkyTime: { value: 692 },
  };
  private domeRT: THREE.WebGLRenderTarget; private domeScene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private stars: THREE.Points; private shoot: THREE.Mesh; private shootT = -8; private rng = new Rng(4); private tick = 0;
  private domeMat: THREE.ShaderMaterial;
  constructor() {
    this.domeRT = new THREE.WebGLRenderTarget(1536, 384, { type: THREE.HalfFloatType, depthBuffer: false });
    this.domeRT.texture.wrapS = THREE.RepeatWrapping;
    this.u.uDome.value = this.domeRT.texture;
    this.setMoon(0.215, 0.285);
    this.domeMat = shader({
      uniforms: this.u, depthTest: false, depthWrite: false, defines: { STEPS: 40 },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uAur, uCloud, uSkyTime; uniform vec3 uAurA, uAurB, uAurC;
        float n(vec2 p){ return texture2D(uNoise,p).r; }
        // thin folded ribbons on the ground plane; extruding them upward gives curtains
        float curtain(vec2 p, float t){
          vec2 w = vec2(n(p*.055+vec2(t*.004,.1)), n(p*.055+vec2(.4,-t*.003)))-.5;
          p += w*7.5; p += (vec2(n(p*.21+t*.006), n(p*.21+.37))-.5)*1.5;
          float a = abs(fract(p.y*.105+n(p*vec2(.022,.05)+t*.002)*1.5)-.5)*2.;
          float r = pow(1.-a,13.);
          r *= .26+.80*smoothstep(.34,.60,n(p*vec2(.030,.012)+vec2(-t*.004,.7)));
          return r*(.55+.9*n(vec2(p.x*.34+t*.02,p.y*.06)));
        }
        void main(){
          float az = (vUv.x-.5)*6.2831853, el = vUv.y*vUv.y*1.5707;
          vec3 rd = vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el));
          vec3 col = vec3(0.); float acc = 0.;
          float y = max(rd.y,.0)*1.75+.075, jit = hash21(gl_FragCoord.xy)*.9;
          for(int i=0;i<STEPS;i++){
            float k = (float(i)+jit)/float(STEPS);
            float h = 1.+k*k*1.35+k*.55;
            vec2 p = rd.xz/y*h*1.25+vec2(3.,0.);
            float d = curtain(p,uSkyTime);
            float base = smoothstep(0.,.05,k), decay = exp(-k*3.6);
            vec3 c = mix(uAurA, uAurB, smoothstep(.08,.45,k)); c = mix(c,uAurC,smoothstep(.35,.95,k));
            c += vec3(.35,.95,.55)*exp(-k*26.)*.55;
            col += c*d*base*decay;
          }
          col *= 6.2/float(STEPS)*uAur*smoothstep(.015,.13,rd.y)*(1.-.55*smoothstep(.62,1.,rd.y));
          col *= .28+.72*smoothstep(-.75,.35,-rd.z);              // strongest to the north
          col += (uAurA*.6+uAurB*.4)*uAur*.018*smoothstep(0.,.2,rd.y)*smoothstep(1.,.2,rd.y);
          col /= 1.+max(col.g,max(col.r,col.b))*.75;               // bright curtains keep their colour
          vec2 cp = rd.xz/(rd.y+.16)*.10+vec2(uSkyTime*.0011,uSkyTime*.0004);
          float c1 = n(cp)*.62+texture2D(uNoise,cp*2.7+.3).g*.38;
          float cl = smoothstep(.74-uCloud*.36,.98-uCloud*.22,c1)*smoothstep(.0,.12,rd.y);
          gl_FragColor = vec4(col,cl);
        }`,
    });
    this.domeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.domeMat));

    const dome = new THREE.Mesh(new THREE.SphereGeometry(5200, 64, 40), shader({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = vec4(p.xy,p.w*.999995,p.w); }',
      fragmentShader: /* glsl */ `
        varying vec3 vD; uniform vec3 uZenith,uMid,uMoonAt,uSunCol; uniform sampler2D uDome; uniform float uMilky,uMoonAmt,uSun,uStars;
        float fb(vec3 p){ return texture2D(uNoise,p.xy*.5+p.z*.31).r*.6+texture2D(uNoise,p.yz*1.1-p.x*.2).g*.4; }
        void main(){
          vec3 rd = normalize(vD); float e = max(rd.y,0.);
          vec3 c = mix(fogColor(vec3(rd.x,0.,rd.z)), uMid, smoothstep(.0,.26,e)); c = mix(c,uZenith,smoothstep(.16,.85,e));
          float md = dot(rd,uMoonAt);
          // sunrise
          c += uSunCol*uSun*(1.4*pow(max(md,0.),24.)+.42*pow(max(md,0.),5.)*exp(-e*5.)+.22*exp(-e*9.));
          c += vec3(1.,.85,.6)*uSun*smoothstep(.99945,.99975,md)*18.;
          // milky way
          vec3 ax = normalize(vec3(.62,.38,.55)); float b = dot(rd,ax);
          float band = exp(-b*b*17.); float f = fb(rd*1.4), f2 = fb(rd*3.7+2.);
          float dust = smoothstep(.40,.74,f2)*exp(-b*b*70.);
          c += (vec3(.30,.40,.68)*f*1.1+vec3(.55,.40,.42)*pow(f,3.)*exp(-b*b*46.)*1.5)*band*(1.-.8*dust)*.17*uMilky*smoothstep(.04,.34,e);
          vec4 D = texture2D(uDome, vec2(atan(rd.x,-rd.z)/6.2831853+.5, sqrt(asin(clamp(rd.y,0.,1.))/1.5707)));
          c += D.rgb;
          // moon
          float R = mix(.0335,.092,uDisco); vec3 mx = normalize(cross(vec3(0.,1.,0.),uMoonAt)), my = cross(uMoonAt,mx);
          vec2 q = vec2(dot(rd,mx),dot(rd,my))/R; float r = length(q);
          if(md>0.){
            float disc = smoothstep(1.,.965,r);
            if(disc>0.){
              vec3 n = vec3(q,sqrt(max(0.,1.-r*r)));
              vec2 s = q*(.52+.08*r*r);
              float mare = smoothstep(.40,.60,texture2D(uNoise,s*.34+vec2(.31,.62)).r);
              float det = texture2D(uNoise,s*1.1+.2).g, fine = texture2D(uNoise,s*3.1).b;
              float t = 1.0-.56*mare+.60*(det-.5)+.30*(fine-.5);
              for(int i=0;i<7;i++){ vec3 h = hash31(float(i)*7.31+2.); vec2 k = (h.xy-.5)*1.5; float cr = length(q-k), w = .05+.10*h.z*h.z; t += .16*smoothstep(w,w*.8,cr)*smoothstep(w*.5,w*.85,cr); t -= .08*smoothstep(w*.8,0.,cr); t += .05*exp(-cr*7.)*step(.6,h.z); }
              float li = smoothstep(-.35,.8,dot(n,normalize(vec3(-.45,.35,.8))));
              vec3 ms = vec3(1.,.955,.86)*t*(.10+li)*.80;
              if(uDisco>.003){ // the moon turns into a mirror ball
                float la = asin(clamp(n.y,-1.,1.)), lo = atan(n.x,n.z)+uTime*.55; float ro = floor(la*4.6), nt = max(4.,floor(29.*cos((ro+.5)/4.6))); float co = floor(lo/6.2832*nt); vec2 tf = vec2(fract(lo/6.2832*nt),fract(la*4.6)); float ed = smoothstep(0.,.10,min(min(tf.x,1.-tf.x),min(tf.y,1.-tf.y))); float k = hash21(vec2(co,ro)+13.);
                float sp = pow(.5+.5*sin(k*60.+uTime*(1.5+k*3.)),9.); vec3 tl = (vec3(.20,.24,.34)+.55*k*k)*(.25+1.1*n.z)+hue(k*3.+uTime*.12)*(.22+2.6*sp)*(.7+.9*uBeat); ms = mix(ms, tl*(.12+.88*ed)*(.35+.65*n.z), uDisco); }
              c = mix(c, ms, disc*max(uMoonAmt,uDisco));
            }
            c += vec3(.62,.74,1.)*uMoonAmt*(.30*exp(-max(r-1.,0.)*1.15)+.085*exp(-max(r-1.,0.)*.26)+.028*exp(-max(r-1.,0.)*.075))*(1.-disc);
            if(uDisco>.003){ float an = atan(q.y,q.x); float bm = pow(.5+.5*sin(an*7.+uTime*.6),10.)+.8*pow(.5+.5*sin(an*11.-uTime*.45+1.),14.); c += hue(an*.32+uTime*.08)*bm*exp(-max(r-1.,0.)*.24)*(1.-disc)*uDisco*(.20+.42*uBeat); }
          }
          // clouds, silver-lined by the moon
          float cl = D.a; vec3 cc = mix(uMid*1.05,uFogCol*1.25,.5)+uMoonCol*(.045+.42*pow(max(md,0.),26.)*uMoonAmt)+D.rgb*.25+uSunCol*uSun*(.10+.6*pow(max(md,0.),6.));
          for(int i=0;i<4;i++){ vec3 fd = normalize(uFlashPos[i]-cameraPosition); cc += uFlashCol[i]*.10*pow(max(dot(fd,rd),0.),10.); c += uFlashCol[i]*.030*pow(max(dot(fd,rd),0.),14.); }
          c = mix(c,cc,cl*.72);
          c += (hash21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.0016;
          gl_FragColor = vec4(max(c,0.),1.);
        }`,
    }));
    dome.renderOrder = 9; (dome.material as THREE.Material).depthTest = true; // behind everything, so painted last
    dome.frustumCulled = false; this.group.add(dome);

    // stars
    const n = 11000, p = new Float32Array(n * 3), s = new Float32Array(n * 4), r = this.rng;
    const ax = new THREE.Vector3(0.62, 0.38, 0.55).normalize(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      do { v.set(r.range(-1, 1), r.range(0.0, 1), r.range(-1, 1)); } while (v.lengthSq() > 1 || v.lengthSq() < 0.05);
      v.normalize();
      if (r.chance(0.45)) { v.addScaledVector(ax, -v.dot(ax) * r.range(0.75, 1)).normalize(); if (v.y < 0) v.negate(); }
      v.multiplyScalar(5000).toArray(p, i * 3);
      const m = Math.pow(r.next(), 6), t = r.next();
      s[i * 4] = 0.42 + m * 3.4; s[i * 4 + 1] = r.next() * 60; s[i * 4 + 2] = t; s[i * 4 + 3] = m;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
    this.stars = new THREE.Points(g, shader({
      uniforms: { ...this.u, uPx: PX }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec4 aS; varying vec3 vC; varying float vB; uniform float uStars, uPx; uniform sampler2D uDome; uniform vec3 uMoonAt;
        void main(){ vec3 rd = normalize(position); vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = vec4(p.xy,p.w*.999995,p.w);
          float tw = .72+.28*sin(uTime*(1.2+aS.y*.06)+aS.y)*sin(uTime*.7+aS.y*2.1);
          float cl = textureLod(uDome, vec2(atan(rd.x,-rd.z)/6.2831853+.5, sqrt(asin(clamp(rd.y,0.,1.))/1.5707)),0.).a;
          float ext = smoothstep(.02,.30,rd.y)*(1.-.92*cl)*smoothstep(.99915,.9975,dot(rd,uMoonAt))*(1.-.6*pow(max(dot(rd,uMoonAt),0.),60.));
          vC = mix(vec3(.66,.78,1.),vec3(1.,.86,.68),smoothstep(.55,1.,aS.z))*aS.x*tw*ext*uStars; vB = aS.w;
          gl_PointSize = (1.25+aS.w*4.2)*uPx; }`,
      fragmentShader: /* glsl */ `varying vec3 vC; varying float vB; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = length(q);
          float a = exp(-d*d*4.5)+vB*.35*(exp(-abs(q.x)*22.)*exp(-abs(q.y)*3.)+exp(-abs(q.y)*22.)*exp(-abs(q.x)*3.));
          if(a<.01||d>1.) discard; gl_FragColor = vec4(vC*a,1.); }`,
    }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -19; this.group.add(this.stars);

    this.shoot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*modelMatrix*vec4(position,1.); gl_Position=vec4(p.xy,p.w*.999995,p.w); }',
      fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){ float y=abs(vUv.y-.5)*2.; float t=pow(clamp(vUv.x,0.,1.),3.); gl_FragColor=vec4(mix(vec3(.5,.7,1.),vec3(1.,.95,.85),t)*t*exp(-y*y*9.)*uA*5.,1.); }',
    }));
    this.shoot.frustumCulled = false; this.shoot.visible = false; this.shoot.renderOrder = -18; this.group.add(this.shoot);
  }
  /** azimuth: 0 = north, + = east (radians). */
  setMoon(az: number, el: number) {
    this.u.uMoonAt.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    U.uMoonDir.value.copy(this.u.uMoonAt.value);
  }
  setSteps(n: number) { const w = n >= 40 ? 1536 : n >= 28 ? 1280 : 896; if (this.domeRT.width !== w) this.domeRT.setSize(w, w / 4); this.domeMat.defines!.STEPS = n; this.domeMat.needsUpdate = true; }
  shootStar() { this.shootT = 0; const a = this.rng.range(-0.9, 0.5), e = this.rng.range(0.32, 0.6); const c = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.shoot.userData.c = c; this.shoot.userData.d = new THREE.Vector3(this.rng.sign() * 0.8, -this.rng.range(0.25, 0.5), 0).normalize(); }
  update(dt: number, renderer: THREE.WebGLRenderer, force = false) {
    this.u.uSkyTime.value += dt * 0.3;
    if (force || this.tick++ % 2 === 0) { const t = renderer.getRenderTarget(); renderer.setRenderTarget(this.domeRT); renderer.render(this.domeScene, this.cam); renderer.setRenderTarget(t); }
    this.shootT += dt;
    if (this.shootT > 14 + (this.tick % 7)) this.shootStar();
    const m = this.shoot, A = (m.material as THREE.ShaderMaterial).uniforms.uA;
    if (this.shootT >= 0 && this.shootT < 1.3 && m.userData.c) {
      const k = this.shootT / 1.3, c = m.userData.c as THREE.Vector3, d = m.userData.d as THREE.Vector3;
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), c).normalize().multiplyScalar(d.x).add(new THREE.Vector3(0, d.y, 0)).normalize();
      const p = c.clone().multiplyScalar(4000).addScaledVector(right, 1500 * k);
      m.matrixAutoUpdate = false; m.matrix.makeBasis(right.clone().multiplyScalar(620 * Math.min(1, k * 4)), new THREE.Vector3().crossVectors(c, right).multiplyScalar(11), c).setPosition(p); m.matrixWorldNeedsUpdate = true;
      A.value = Math.sin(k * Math.PI) * this.u.uStars.value; m.visible = true;
    } else { A.value = 0; m.visible = false; }
  }
}
/** Device-pixel scale for point sprites; set by the pipeline. */
export const PX = { value: 1 };
