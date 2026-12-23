// ตัวช่วยกลาง: สุ่ม, นอยส์, รวมเรขาคณิต และตัวแปรร่วม G
import * as T from 'three';
export const G = { zombies: [], humans: [], vehicles: [], pieces: [], drops: [], paused: true, day: 1, hour: 8, q: 1, diff: 1 };
// ตั้งเวลาตามเวลาในเกม (หยุดเมื่อพักเกม)
const Tm = []; G.after = (s, f) => Tm.push([s, f]); export const upTimers = dt => { for (let i = Tm.length - 1; i >= 0; i--) if ((Tm[i][0] -= dt) <= 0) Tm.splice(i, 1)[0][1](); };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const P = new Float32Array(65536); { const r = rng(77); for (let i = 0; i < 65536; i++) P[i] = r(); }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const g = (i, j) => P[(i & 255) | ((j & 255) << 8)];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), a), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), a), b);
}
export function fbm(x, y, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += noise(x, y) * a; t += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 31; } return s / t; }
const cc = new Map();
export function rgb(h) { if (Array.isArray(h)) return h; let c = cc.get(h); if (!c) { const k = new T.Color(h); c = [k.r, k.g, k.b]; cc.set(h, c); } return c; }
export const tint = (h, k) => { const c = rgb(h); return [c[0] * k, c[1] * k, c[2] * k]; };

const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Batch: สะสมรูปทรงหลายชิ้นเป็น mesh เดียว เพื่อลด draw call
export class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  box(cx, cy, cz, sx, sy, sz, col, o = {}) {
    const c = rgb(col), us = o.uv || .5, ry = o.ry || 0, rx = o.rx || 0, rz = o.rz || 0, ao = o.ao === undefined ? .8 : o.ao;
    const m = ry || rx || rz ? new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')) : null, V = new T.Vector3();
    for (const [nx, ny, nz] of FACES) {
      if (o.skip && o.skip(nx, ny, nz)) continue;
      const b = this.p.length / 3;
      for (let k = 0; k < 4; k++) {
        const s = k & 1 ? 1 : -1, t = k & 2 ? 1 : -1;
        let x, y, z, u, v;
        if (nx) { x = nx * sx / 2; y = t * sy / 2; z = -s * nx * sz / 2; u = z + cz; v = y + cy; }
        else if (ny) { y = ny * sy / 2; x = s * sx / 2; z = -t * ny * sz / 2; u = x + cx; v = z + cz; }
        else { z = nz * sz / 2; x = s * nz * sx / 2; y = t * sy / 2; u = x + cx; v = y + cy; }
        const sh = ny ? (ny < 0 ? .7 : 1) : (t < 0 && sy > .8 ? ao : 1), cl = [c[0] * sh, c[1] * sh, c[2] * sh];
        let a = nx, d = ny, e = nz;
        if (m) { V.set(x, y, z).applyMatrix4(m); x = V.x; y = V.y; z = V.z; V.set(nx, ny, nz).applyMatrix4(m); a = V.x; d = V.y; e = V.z; }
        this.vert(x + cx, y + cy, z + cz, a, d, e, u * us, v * us, cl);
      }
      this.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    return this;
  }
  // รูปทรงใด ๆ ของ three + ตำแหน่ง/หมุน/ย่อขยาย
  geo(g, col, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], uv = 1) {
    const c = rgb(col), m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(...scl)), nm = new T.Matrix3().getNormalMatrix(m);
    const V = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, b = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      V.fromBufferAttribute(P, k).applyMatrix4(m); const x = V.x, y = V.y, z = V.z; V.fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
      this.vert(x, y, z, V.x, V.y, V.z, U ? U.getX(k) * uv : 0, U ? U.getY(k) * uv : 0, c);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k);
    return this;
  }
  cyl(x, y, z, r, len, col, axis = 'z', seg = 10, r2 = r) { const g = new T.CylinderGeometry(r2, r, len, seg); return this.geo(g, col, [x, y, z], axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : [0, 0, 0]); }
  sph(x, y, z, r, col, s = [1, 1, 1], seg = 10) { return this.geo(new T.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), col, [x, y, z], [0, 0, 0], s); }
  tri(a, b, c, col, uv) { // สามเหลี่ยมเดี่ยว
    const A = new T.Vector3(...a), B = new T.Vector3(...b), C = new T.Vector3(...c), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), k = rgb(col), i = this.p.length / 3;
    [A, B, C].forEach((v, j) => this.vert(v.x, v.y, v.z, n.x, n.y, n.z, uv ? uv[j][0] : (v.x + v.z) * .5, uv ? uv[j][1] : v.y * .5, k)); this.i.push(i, i + 1, i + 2); return this;
  }
  quad(a, b, c, d, col, uv) { return this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2]]).tri(a, c, d, col, uv && [uv[0], uv[2], uv[3]]); }
  get empty() { return !this.i.length; }
  build() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function ctex(w, h, draw, o = {}) { const t = new T.CanvasTexture(canvas(w, h, draw)); if (o.srgb !== false) t.colorSpace = T.SRGBColorSpace; if (o.repeat !== false) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = o.aniso || 4; return t; }
