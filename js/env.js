// ท้องฟ้า กลางวันกลางคืน สภาพอากาศ แสง ฝน
import * as T from 'three';
import { G, clamp, lerp, damp, smooth, rnd, pick } from './util.js';
import { WEATHER } from './data.js';
import { M, lamps, leafU } from './world.js';
import { ceiling } from './phys.js';
import { snd } from './sound.js';
export const wxn = t => G.clim && G.clim.snow && WEATHER[t].r ? (t === 'storm' ? 'พายุหิมะ' : 'หิมะตก') : G.clim && G.clim.desert && t === 'storm' ? 'พายุทราย' : G.clim && G.clim.t < -5 && t === 'hot' ? 'แดดอุ่น' : WEATHER[t].n;
export const E = { type: 'clear', next: 6, c: .2, r: 0, f: 0, w: .4, flash: 0, bolt: 8, wet: 0, night: 0, temp: 30, ambient: 1, under: false };
let sky, sun, hemi, rain, splash, pts = [], fogC = new T.Color(), day = 0; export let spot, spotT, carSpot, carT;
const col = h => new T.Color(h), mix = (a, b, t) => a.clone().lerp(b, t);
const K = { dz: col(0x5c98c4), dh: col(0xc8dcdc), sz: col(0x2b3a6b), sh: col(0xf0955a), nz: col(0x05080f), nh: col(0x141d2c), gz: col(0x59636c), gh: col(0x98a1a5) };
export function initEnv(q) {
  sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: col(0) }, hor: { value: col(0) }, sd: { value: new T.Vector3() }, md: { value: new T.Vector3() }, sc: { value: col(0xffffff) }, cl: { value: .3 }, cc: { value: col(0xffffff) }, cd: { value: col(0x888888) }, st: { value: 0 }, t: { value: 0 }, fl: { value: 0 }, fg: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sd,md,sc,cc,cd;uniform float cl,st,t,fl,fg;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=n(p)*a;p=p*2.03+vec2(13.1,7.7);a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.55));float s=max(dot(v,sd),0.);
c+=sc*(pow(s,900.)*14.+pow(s,60.)*.35+pow(s,7.)*.16)*(1.-cl*.85);
if(st>.01&&v.y>0.){vec2 g=vec2(atan(v.z,v.x)*70.,v.y*90.);vec2 i=floor(g),f=fract(g)-.5;float r=h(i);c+=vec3(.8,.88,1.)*smoothstep(.12,0.,length(f-(vec2(h(i+3.),h(i+7.))-.5)*.6))*step(.93,r)*st*(.5+.5*sin(t*2.+r*90.))*(1.-cl);
float m=dot(v,md);c+=vec3(.95,.93,.82)*smoothstep(.99945,.99955,m)*(.65+.35*fb(v.xy*70.))*st*1.6+vec3(.3,.36,.5)*pow(max(m,0.),180.)*st*.5;}
if(v.y>.015){vec2 u=v.xz/(v.y+.09)*1.05+t*.006;float a=fb(u),b=fb(u*2.3+4.);float k=smoothstep(.72-cl*.55,.98-cl*.38,a*.75+b*.38);float sh=clamp((fb(u+sd.xz*.16)-a)*2.6+.55,0.,1.);vec3 q=mix(cd,cc,sh)+sc*pow(s,9.)*.45*(1.-cl*.8);c=mix(c,q,k*smoothstep(.015,.16,v.y)*.96);}
c=mix(c,hor,max(fg*smoothstep(.75,0.,y),smoothstep(.07,0.,v.y)));c+=fl*vec3(.55,.6,.8);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); sky.renderOrder = -10; sky.frustumCulled = false; G.scene.add(sky);
  hemi = new T.HemisphereLight(0xffffff, 0x6a6048, 1); G.scene.add(hemi); sun = new T.DirectionalLight(0xffffff, 3); if (q > 0 || 1) { sun.castShadow = true; const s = sun.shadow, z = q > 1 ? 46 : 32; s.mapSize.setScalar(q > 1 ? 2048 : 1024); Object.assign(s.camera, { left: -z, right: z, top: z, bottom: -z, near: 1, far: 260 }); s.bias = -.0004; s.normalBias = .04; } G.scene.add(sun, sun.target);
  G.scene.fog = new T.Fog(0xffffff, 40, 460); for (let i = 0; i < 3; i++) { const p = new T.PointLight(0xffa050, 0, 17, 1.7); G.scene.add(p); pts.push(p); }
  const sp = () => { const l = new T.SpotLight(0xfff0d0, 0, 46, .5, .55, 1.3); G.scene.add(l, l.target); return l; }; spot = sp(); carSpot = sp(); carSpot.angle = .62; carSpot.distance = 70;
  const n = q > 1 ? 5200 : q ? 3000 : 1600, g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('o', new T.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
  rain = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sn: { value: G.clim.snow ? 1 : 0 }, t: { value: 0 }, c: { value: new T.Vector3() }, a: { value: 0 }, w: { value: 0 }, k: { value: col(0xaabbcc) }, rc: { value: new T.Vector4(1, 1, -1, -1) }, ry: { value: 0 } }, side: T.DoubleSide,
    vertexShader: 'attribute vec3 o;uniform float t,w,sn;uniform vec3 c;varying float f;varying vec3 W;void main(){vec3 s=vec3(34.,17.,34.),p=o*s;p.y-=t*mix(17.+o.x*5.,2.+o.x*1.4,sn);p.x+=t*w*3.+sn*sin(t*1.3+o.z*40.)*.5;p=mod(p-c+s*.5,s)-s*.5+c;vec3 r=normalize(cross(vec3(0,1,0),cameraPosition-p));p+=r*position.x*mix(.007,.028,sn)+vec3(-w*.12*(1.-sn),1.,0.)*position.y*mix(.62,.056,sn);W=p;f=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float a,ry,sn;uniform vec3 k;uniform vec4 rc;varying float f;varying vec3 W;void main(){if(W.x>rc.x&&W.x<rc.z&&W.z>rc.y&&W.z<rc.w&&W.y<ry)discard;gl_FragColor=vec4(k,a*mix(.15+f*.45,1.,sn));}' })); rain.frustumCulled = false; rain.renderOrder = 5; G.scene.add(rain);
}
export function setWeather(t) { E.type = t; E.next = rnd(3, 7); }
export const isNight = () => G.hour < 5.6 || G.hour > 18.6;
const tmp = new T.Vector3(), sd = new T.Vector3(), md = new T.Vector3(); let ut = 0; const cur = [];
export function upEnv(dt, cam, p) {
  const gh = dt / 60; if (!G.paused) { G.hour += gh * (G.timeK || 1); if (G.hour >= 24) { G.hour -= 24; G.day++; } E.next -= gh; if (E.next < 0) { const o = E.type; setWeather(pick(G.clim.wx.filter(q => q !== o && !(o === 'clear' && q === 'storm')))); G.msg && G.msg('อากาศ: ' + wxn(E.type)); } }
  const ds = G.clim.desert && E.type === 'storm', W = ds ? { c: .5, r: 0, f: .97, w: 2.4 } : WEATHER[E.type]; for (const k of ['c', 'r', 'f', 'w']) E[k] = damp(E[k], W[k], .22, dt); E.wet = clamp(E.wet + (E.r > .2 ? E.r * .05 : -.012) * dt);
  const h = G.hour, a = (h - 6) / 12 * Math.PI, sy = Math.sin(a), D = smooth(-.12, .3, sy), S = Math.exp(-Math.pow((sy - .04) / .2, 2)), g = clamp(E.c * .9 + E.f * .4); E.night = 1 - D; day = D;
  sd.set(Math.cos(a) * .9, sy, .38).normalize(); md.set(-Math.cos(a) * .8, Math.abs(sy) * .8 + .25, -.4).normalize(); const u = sky.material.uniforms;
  const zc = mix(mix(K.nz, K.dz, D), K.sz, S * .7 * (1 - g)), hc = mix(mix(K.nh, K.dh, D), K.sh, S * .85 * (1 - g * .8)), lum = lerp(.055, 1, D); zc.lerp(K.gz.clone().multiplyScalar(lum), g * .8); hc.lerp(K.gh.clone().multiplyScalar(lum), g * .75); if (ds) { const k = lum; hc.lerp(col(0xd0a468).multiplyScalar(k), E.f); zc.lerp(col(0xb08850).multiplyScalar(k), E.f * .8); } else if (E.type === 'storm') { zc.multiplyScalar(.6); hc.multiplyScalar(.75); }
  E.flash = Math.max(0, E.flash - dt * 3.4); if (E.type === 'storm' && !G.clim.snow && E.r > .5 && !G.paused) { if ((E.bolt -= dt) < 0) { E.bolt = rnd(5, 17); E.flash = 1.1; setTimeout(() => E.flash = .8, 130); const d = rnd(.4, 2.6); setTimeout(() => snd('thunder', 1.3 - d * .3), d * 1000); } }
  u.top.value.copy(zc); u.hor.value.copy(hc); u.sd.value.copy(sd); u.md.value.copy(md); u.sc.value.set(1, lerp(.55, .92, D), lerp(.25, .75, D)).multiplyScalar(clamp(sy * 5 + .6)); u.cl.value = E.c; u.cc.value.copy(mix(mix(col(0x2a3240), col(0xffffff), D), K.sh, S * .5)).multiplyScalar(lerp(1, .72, E.c)); u.cd.value.copy(mix(col(0x0c1018), col(0x8a97a4), D)).multiplyScalar(lerp(1, .62, E.c)); u.st.value = smooth(.1, -.12, sy); u.t.value += dt; u.fl.value = E.flash * .5; u.fg.value = E.f * .9; sky.position.copy(cam.position);
  fogC.copy(hc); if (E.flash) fogC.addScalar(E.flash * .2); const F = G.scene.fog; F.color.copy(fogC); const cl = lerp(lerp(470, 400, E.r), 62, smooth(.55, 1, E.f)); F.far = cl * lerp(.72, 1, D); F.near = F.far * lerp(.12, .02, E.f);
  const moon = sy < -.02, L = moon ? md : sd, si = moon ? .55 * smooth(-.02, -.2, sy) : smooth(-.02, .25, sy) * 2.5; sun.intensity = si * (1 - E.c * .72) * (1 - E.f * .4); if (moon) sun.color.setRGB(.5, .64, 1); else sun.color.setRGB(1, lerp(.66, .95, smooth(0, .5, sy)), lerp(.42, .82, smooth(0, .5, sy)));
  const R = 1 / 8; tmp.set(Math.round(p.x * R) / R, p.y, Math.round(p.z * R) / R); sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(L, 120);
  hemi.intensity = lerp(.95, 3.1, D) * lerp(1, .82, E.c) + E.flash * 2.4; hemi.color.copy(mix(mix(col(0x5a70a0), col(0xe8eee8), D), K.sh, S * .35)); hemi.groundColor.copy(mix(col(0x2a3040), col(0xb0a084), D));
  // เปียก
  const w = G.clim.snow ? 0 : E.wet; if (M.ground) { M.ground.color.setScalar(1 - w * .34); M.ground.roughness = 1 - w * .35; for (const k of ['g0', 'g1', 'g2']) { M[k].color.setScalar(1 - w * .3); M[k].roughness = 1 - w * .55; } M.water.color.copy(mix(col(0x0a1a22), col(G.clim.snow ? 0xa8c8d8 : 0x468c98), D)); M.water.emissive.copy(hc).multiplyScalar(.3); }
  // ฝน + ช่องหลังคา
  if ((ut -= dt) < 0) { ut = .25; const c = ceiling(p.x, p.z, p.y + 1.2); E.under = c < p.y + 14; const b = G.inB, r = rain.material.uniforms; if (b) { r.rc.value.set(b.x0 - .1, b.z0 - .1, b.x1 + .1, b.z1 + .1); r.ry.value = b.top; } else if (E.under) { r.rc.value.set(p.x - 3.4, p.z - 3.4, p.x + 3.4, p.z + 3.4); r.ry.value = c; } else r.rc.value.set(1, 1, -1, -1);
    cur.length = 0; for (const l of lamps) if (!l.off && (l.always || E.night > .45) && Math.hypot(l.x - p.x, l.z - p.z) < 60) cur.push(l); cur.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); }
  pts.forEach((l, i) => { const s = cur[i]; if (!s) { l.intensity = 0; return; } l.position.set(s.x, s.y, s.z); l.color.setHex(s.c); l.intensity = s.i * lerp(.35, 1, E.night) * (s.fire ? .82 + Math.sin(u.t.value * 13 + i) * .1 + Math.random() * .12 : 1); });
  const ru = rain.material.uniforms; rain.visible = E.r > .03; ru.a.value = E.r * lerp(.4, .75, D); ru.t.value += dt; ru.c.value.copy(cam.position); ru.w.value = E.w; ru.k.value.copy(hc).addScalar(G.clim.snow ? .5 * D + .1 : .12);
  leafU.uW.value = E.w; E.temp = lerp(23, 35, smooth(-.3, 1, sy)) + G.clim.t + (E.type === 'hot' ? 6 : 0) - E.r * 7 - E.f * 3; E.ambient = D;
  if (G.nv) { const k = E.night; hemi.intensity = lerp(hemi.intensity, 4.6, k); hemi.color.lerp(col(0xffffff), k); hemi.groundColor.lerp(col(0x9a9a9a), k); F.color.lerp(col(0x55605a), k * .7); u.hor.value.lerp(col(0x55605a), k * .7); u.top.value.lerp(col(0x28302c), k * .7); }
  G.renderer.toneMappingExposure = lerp(1.3, 1.02, D) * (G.clim.snow ? lerp(1, .82, D) : G.clim.desert ? lerp(1, .9, D) : 1);
}
