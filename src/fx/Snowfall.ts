import * as THREE from 'three';
import { shader } from '../core/shared';
import { Rng } from '../core/rng';
import { flakeAtlas } from '../textures/procedural';
import { PX } from '../world/Sky';

/** Snow in three depths, always wrapped around the camera, plus ground drift and floating gold dust. */
export class Snowfall {
  group = new THREE.Group(); u = { uAmt: { value: 0.6 }, uSize: { value: 1 }, uFall: { value: 1 }, uHeart: { value: 0 }, uSnowT: { value: 0 }, uGust: { value: new THREE.Vector2() }, tF: { value: flakeAtlas() }, uPx: PX }; dust: THREE.Points; dustU = { uDust: { value: 0.5 }, uDustC: { value: new THREE.Color(0xffc468) } };
  private layers: { m: THREE.Points; n: number }[] = [];
  constructor(q = 1) {
    const r = new Rng(55), layer = (n: number, box: number, size: number, order: number, near: number) => {
      const p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([r.next() * box, r.next() * box, r.next() * box], i * 3); a.set([r.next(), r.next(), r.next(), i / n], i * 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
      const m = new THREE.Points(g, shader({
        uniforms: { ...this.u, uBox: { value: box }, uS: { value: size }, uNear: { value: near } }, transparent: true, depthWrite: false,
        vertexShader: /* glsl */ `attribute vec4 aR; varying vec4 vC; varying vec4 vR; uniform float uBox, uS, uPx, uAmt, uSize, uFall, uSnowT, uNear, uHeart; uniform vec2 uGust;
          void main(){ float v = mix(.65,1.5,aR.x); vec3 q = position; q.y -= uSnowT*v*1.15; q.xz += uGust*(.7+aR.y*.6); float t = uTime;
            q += vec3(sin(t*(.5+aR.y)+aR.z*40.)+.4*sin(t*1.9+aR.x*20.),0.,cos(t*(.45+aR.z)+aR.x*40.))*(.35+.35*aR.y)*(.6+uWind);
            q = mod(q-cameraPosition,uBox)-uBox*.5+cameraPosition; vec4 mv = viewMatrix*vec4(q,1.); float d = -mv.z; gl_Position = projectionMatrix*mv;
            float s = uS*uSize*mix(.55,1.4,aR.y*aR.y)*projectionMatrix[1][1]*450.*uPx/max(d,.3); float px = max(s,1.3*uPx); float fade = min(1.,s/px); fade *= smoothstep(uNear,uNear*3.,d)*smoothstep(uBox*.5,uBox*.34,length(q-cameraPosition)); fade *= smoothstep(aR.w,aR.w-.04,uAmt)*step(-.3,q.y);
            gl_PointSize = min(px,46.*uPx);
            vec3 l = uMoonCol*.40+uFogCol*1.1+worldLight(q,vec3(0.,.2,0.))*.62; for(int i=0;i<4;i++) l += uFlashCol[i]*.02; l = applyFog(l,q,cameraPosition);
            float tw = pow(max(0.,sin(t*(2.+aR.x*4.)+aR.z*60.)),18.); vC = vec4(l*(1.+tw*1.6),fade*mix(.95,.55,smoothstep(8.,26.*uPx,px))); vR = vec4(t*(aR.x-.5)*2.4+aR.y*6.28, floor(aR.z*4.), step(aR.x,uHeart*.36), px); }`,
        fragmentShader: /* glsl */ `varying vec4 vC; varying vec4 vR; uniform sampler2D tF; void main(){ vec2 q = gl_PointCoord-.5; float a;
          if(vR.z>.5&&vR.w>4.){ vec2 p = q*2.7; p.y = -p.y+.12; p.x = abs(p.x); float h = dot(p,p)-.32; a = smoothstep(.12,-.05,h*h*h*5.-p.x*p.x*p.y*p.y*p.y*5.+h*.34); if(a*vC.a<.01) discard; gl_FragColor = vec4(vC.rgb*vec3(1.5,.62,.78)+vec3(.10,.02,.04),a*vC.a*.8); return; }
          if(vR.w<7.){ a = smoothstep(.5,.05,length(q)); } else { float c = cos(vR.x), s = sin(vR.x); vec2 k = mat2(c,-s,s,c)*q*1.18; if(max(abs(k.x),abs(k.y))>.5) discard; a = texture2D(tF,(vec2(mod(vR.y,2.),floor(vR.y/2.))+k+.5)*.5).a; }
          a *= vC.a; if(a<.01) discard; gl_FragColor = vec4(vC.rgb,a); }`,
      })); m.frustumCulled = false; m.renderOrder = order; m.name = 'snow'; this.group.add(m); this.layers.push({ m, n });
    };
    layer(Math.round(15000 * q), 90, 0.055, 10, 6); layer(Math.round(6500 * q), 30, 0.042, 11, 1.4); layer(Math.round(900 * q), 9, 0.03, 12, 0.5);
    // drift skating over the ground and off the roofs
    { const n = Math.round(2600 * q), p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([r.next() * 70, Math.pow(r.next(), 3) * 1.3, r.next() * 70], i * 3); a.set([r.next(), r.next(), r.next(), r.next()], i * 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
      const m = new THREE.Points(g, shader({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aR; varying vec4 vC; uniform float uPx, uAmt; uniform vec2 uGust; void main(){ vec3 q = position; q.xz += uGust*(2.4+aR.x*2.); q.xz = mod(q.xz-cameraPosition.xz,70.)-35.+cameraPosition.xz; float gu = smoothstep(.45,.75,texture2D(uNoise,q.xz*.008-uGust*.004).r); q.y += .06+gu*aR.y*.7+.15*sin(uTime*2.+aR.z*40.); vec4 mv = viewMatrix*vec4(q,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(.035*projectionMatrix[1][1]*450.*uPx/-mv.z,1.2*uPx,9.*uPx); vec3 l = uMoonCol*.42+uFogCol+worldLight(q,vec3(0.,1.,0.))*.55; vC = vec4(applyFog(l,q,cameraPosition),gu*.55*uWind*smoothstep(.6,3.,-mv.z)*smoothstep(35.,20.,length(q.xz-cameraPosition.xz))*step(length(cameraPosition.y),30.)); }`, fragmentShader: 'varying vec4 vC; void main(){ float a = smoothstep(1.,.1,length(gl_PointCoord*2.-1.))*vC.a; if(a<.01) discard; gl_FragColor = vec4(vC.rgb,a); }' })); m.frustumCulled = false; m.renderOrder = 10; m.name = 'drift'; this.group.add(m); this.layers.push({ m, n }); }
    // gold dust breathing around the great tree
    { const n = Math.round(1900 * q), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r.next(), r.next(), r.next(), r.next()], i * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
      this.dust = new THREE.Points(g, shader({ uniforms: { ...this.dustU, uPx: PX }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aR; varying vec3 vC; uniform float uDust, uPx; uniform vec3 uDustC; void main(){ float t = fract(aR.x+uTime*(.006+.010*aR.w)); float y = t*50.; float R = (15.5*pow(max(0.,1.-y/50.),.8)+1.8)+aR.z*aR.z*17.; float a = aR.y*6.2832+uTime*(.03+.05*aR.w)+y*.06; vec3 p = vec3(sin(a)*R+sin(uTime*.6+aR.z*40.)*.7,y+sin(uTime*.5+aR.w*30.)*.6,cos(a)*R+cos(uTime*.5+aR.y*40.)*.7); vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; float s = mix(.05,.15,aR.w*aR.w)*projectionMatrix[1][1]*450.*uPx/max(-mv.z,1.); float q = max(s,1.7*uPx); float tw = .25+.75*pow(.5+.5*sin(uTime*(1.4+aR.z*3.)+aR.w*60.),3.); vC = uDustC*tw*uDust*sin(t*3.1416)*min(1.,s/q+.25)*1.7*step(aR.y,.35+uDust*.65); gl_PointSize = min(q,26.*uPx); }`, fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord*2.-1.); if(d>1.) discard; gl_FragColor = vec4(vC*(exp(-d*d*9.)*1.6+pow(1.-d,3.)*.35),1.); }' })); this.dust.frustumCulled = false; this.dust.renderOrder = 9; this.dust.name = 'dust'; this.group.add(this.dust); }
  }
  setDensity(k: number) { for (const l of this.layers) l.m.geometry.setDrawRange(0, Math.round(l.n * k)); }
  update(dt: number, wind: number) { this.u.uSnowT.value += dt * this.u.uFall.value; this.u.uGust.value.x += dt * (0.5 + wind * 2.6); this.u.uGust.value.y += dt * (0.2 + wind * 0.7); }
}
