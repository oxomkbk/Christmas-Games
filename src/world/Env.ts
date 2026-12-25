import * as THREE from 'three';
import { Rng } from '../core/rng';

/** Studio-style reflection environments: cool night above, a warm band of village bokeh around. */
export interface Envs { ornament: THREE.Texture; night: THREE.Texture; equirect: THREE.Texture }
export function buildEnvs(renderer: THREE.WebGLRenderer): Envs {
  const pm = new THREE.PMREMGenerator(renderer);
  const make = (bokeh: number, warm: number) => {
    const s = new THREE.Scene(), r = new Rng(31);
    s.add(new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { w: { value: warm } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float w; void main(){ vec3 n = normalize(d); float y = n.y;
        vec3 c = mix(vec3(.045,.075,.16),vec3(.012,.026,.075),smoothstep(0.,.8,y));
        c += vec3(.03,.16,.13)*exp(-pow((y-.42)*4.,2.))*smoothstep(.3,-.8,n.z);
        c = mix(c, vec3(.16,.19,.28), smoothstep(-.02,-.35,y));
        c += vec3(1.,.50,.17)*w*exp(-pow((y+.02)*6.5,2.))*.6;
        gl_FragColor = vec4(c,1.); }`,
    })));
    const g = new THREE.SphereGeometry(1, 12, 8);
    const mats = [[14, 7, 2.2], [16, 9.5, 4.2], [12, 3.2, 0.8], [9, 11, 14], [15, 2, 0.9]].map((c) => { const m = new THREE.MeshBasicMaterial(); m.color.setRGB(c[0], c[1], c[2]); return m; });
    for (let i = 0; i < bokeh; i++) {
      const m = new THREE.Mesh(g, mats[r.chance(0.86) ? r.int(0, 1) : r.int(2, 4)]), a = r.next() * 6.283, y = r.gauss() * 0.16 + 0.02;
      const R = 60; m.position.set(Math.cos(a) * R, y * R, Math.sin(a) * R); m.scale.setScalar(r.range(0.35, 1.25)); s.add(m);
    }
    const moon = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); (moon.material as THREE.MeshBasicMaterial).color.setRGB(9, 11, 15); moon.position.set(20, 34, -50); moon.scale.setScalar(4.5); s.add(moon);
    const box = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); (box.material as THREE.MeshBasicMaterial).color.setRGB(0.75, 0.9, 1.3); box.position.set(-30, 40, 40); box.lookAt(0, 0, 0); s.add(box);
    return s;
  };
  const so = make(190, 1), sn = make(26, 0.35);
  const ornament = pm.fromScene(so, 0.0, 0.1, 200).texture, night = pm.fromScene(sn, 0.02, 0.1, 200).texture;
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(0.1, 200, rt); cc.update(renderer, so);
  pm.dispose();
  return { ornament, night, equirect: rt.texture };
}

import { shader } from '../core/shared';
/** Cut crystal: dispersive refraction + reflection of the environment, facet sparkle, inner light. */
export function crystalMaterial(cube: THREE.Texture, o: { tint?: number; glow?: THREE.IUniform; instanced?: boolean; hang?: boolean; opacity?: number } = {}) {
  return shader({
    uniforms: { tCube: { value: cube }, uTint: { value: new THREE.Color(o.tint ?? 0xffffff) }, uGlow: o.glow ?? { value: 0 }, uOp: { value: o.opacity ?? 0.92 } },
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec3 vWP; varying vec3 vL; void main(){ vec3 p = position; vL = position;
      #ifdef USE_INSTANCING
        ${o.hang ? 'float ph = instanceMatrix[3].x*3.1+instanceMatrix[3].z*2.3; p.x += p.y*sin(uTime*1.3+ph)*.13*(uWind+.3); p.z += p.y*cos(uTime*1.1+ph)*.13*(uWind+.3);' : ''}
        vec4 w = modelMatrix*instanceMatrix*vec4(p,1.); w.xyz += windOffset(w.xyz);${o.hang ? ' w.xyz = treeDance(w.xyz);' : ''}
      #else
        vec4 w = modelMatrix*vec4(p,1.);
      #endif
      vWP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `varying vec3 vWP; varying vec3 vL; uniform samplerCube tCube; uniform vec3 uTint; uniform float uGlow, uOp;
      void main(){ vec3 n = normalize(cross(dFdx(vWP),dFdy(vWP))); vec3 v = normalize(vWP-cameraPosition); if(dot(n,v)>0.) n = -n;
        float f = .06+.94*pow(1.-max(dot(-v,n),0.),4.);
        vec3 r = textureLod(tCube,reflect(v,n),0.).rgb;
        vec3 t = vec3(textureLod(tCube,refract(v,n,.70),1.).r,textureLod(tCube,refract(v,n,.66),1.).g,textureLod(tCube,refract(v,n,.62),1.).b);
        vec3 e = worldLight(vWP,n);
        vec3 c = mix(t*uTint,r,f)*(.35+.5*min(dot(e,vec3(.4)),2.))+uTint*e*.10;
        float gl = pow(max(0.,sin(dot(n,vec3(17.,31.,23.))*3.+uTime*1.4+vWP.x*2.)),28.);
        c += vec3(1.,.93,.8)*gl*(1.2+uGlow*2.5)*min(dot(e,vec3(.5)),1.5);
        c += uTint*vec3(1.,.74,.36)*uGlow*(.55+.9*max(dot(-v,n),0.));
        gl_FragColor = vec4(applyFog(c,vWP,cameraPosition),mix(uOp,1.,f)); }`,
  });
}
