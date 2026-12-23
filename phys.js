// การชนแบบ AABB บนกริด + ความสูงพื้น + ยิงรังสี
import { clamp } from './util.js';
// แผนที่กว้าง 6.48 กม.; OH คือครึ่งความกว้างของแผนที่รุ่นแรก (4.32 กม.) ซึ่งยังสร้างเหมือนเดิมทุกชิ้น เพื่อให้เซฟเก่าใช้ได้
export const SIZE = 6480, HALF = 3240, OH = 2160, N = 1080, CELL = 6, WATER = 0;
export const H = new Float32Array((N + 1) * (N + 1));
export function groundH(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, N - .001), fz = clamp((z + HALF) / CELL, 0, N - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * (N + 1) + i;
  const a = H[k], b = H[k + 1], c = H[k + N + 1], d = H[k + N + 2];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const S = 6, grid = new Map(), key = (i, j) => (i + 1024) * 2048 + (j + 1024);
let stamp = 0;
export function addCol(x0, y0, z0, x1, y1, z1, kind = 'wall', ref = null) {
  const c = { x0, y0, z0, x1, y1, z1, kind, ref, s: 0, off: false };
  for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); }
  return c;
}
export const boxCol = (x, y, z, sx, sy, sz, kind, ref) => addCol(x - sx / 2, y - sy / 2, z - sz / 2, x + sx / 2, y + sy / 2, z + sz / 2, kind, ref);
export function rmCol(c) {
  for (let i = Math.floor(c.x0 / S); i <= Math.floor(c.x1 / S); i++) for (let j = Math.floor(c.z0 / S); j <= Math.floor(c.z1 / S); j++) { const a = grid.get(key(i, j)); if (a) { const n = a.indexOf(c); if (n >= 0) a.splice(n, 1); } }
}
export function query(x0, z0, x1, z1, out = []) {
  stamp++; out.length = 0;
  for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) {
    const a = grid.get(key(i, j)); if (a) for (const c of a) if (c.s !== stamp && !c.off) { c.s = stamp; if (c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1) out.push(c); }
  } return out;
}
const Q = [], Q2 = [];
// พื้นที่ยืนได้สูงสุดที่ไม่เกิน y + step
export function support(x, z, r, y, step = .5) {
  let h = groundH(x, z); const k = r * .6; if (!grid.get(key(Math.floor((x - k) / S), Math.floor((z - k) / S))) && !grid.get(key(Math.floor((x + k) / S), Math.floor((z + k) / S)))) return h; query(x - k, z - k, x + k, z + k, Q);
  for (const c of Q) if (c.y1 <= y + step && c.y1 > h) h = c.y1; return h;
}
export function ceiling(x, z, y) { let h = Infinity; query(x - .1, z - .1, x + .1, z + .1, Q); for (const c of Q) if (c.y0 >= y && c.y0 < h) h = c.y0; return h; }
export function overlap(x0, y0, z0, x1, y1, z1) { query(x0, z0, x1, z1, Q2); for (const c of Q2) if (c.y1 > y0 && c.y0 < y1) return c; return null; }
// ดันวงกลมออกจากกล่อง; คืนตัวชนล่าสุด
export function resolve(p, r, h = 1.7, step = .5) {
  let hit = null;
  for (let it = 0; it < 3; it++) {
    let any = false; query(p.x - r, p.z - r, p.x + r, p.z + r, Q);
    for (const c of Q) {
      if (c.y1 <= p.y + step || c.y0 >= p.y + h) continue;
      const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1); let dx = p.x - nx, dz = p.z - nz; const d = dx * dx + dz * dz;
      if (d >= r * r) continue;
      if (d > 1e-8) { const l = Math.sqrt(d), m = (r - l) / l; p.x += dx * m; p.z += dz * m; }
      else { const a = p.x - c.x0, b = c.x1 - p.x, e = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c.x0 - r; else if (m === b) p.x = c.x1 + r; else if (m === e) p.z = c.z0 - r; else p.z = c.z1 + r; }
      hit = c; any = true;
    } if (!any) break;
  } return hit;
}
function slab(c, o, d, max) {
  let t0 = 0, t1 = max, ax = -1, sg = 0;
  for (let k = 0; k < 3; k++) {
    const O = k === 0 ? o.x : k === 1 ? o.y : o.z, D = k === 0 ? d.x : k === 1 ? d.y : d.z, lo = k === 0 ? c.x0 : k === 1 ? c.y0 : c.z0, hi = k === 0 ? c.x1 : k === 1 ? c.y1 : c.z1;
    if (Math.abs(D) < 1e-9) { if (O < lo || O > hi) return null; continue; }
    let a = (lo - O) / D, b = (hi - O) / D, s = -1; if (a > b) { const q = a; a = b; b = q; s = 1; }
    if (a > t0) { t0 = a; ax = k; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return null;
  } return { t: t0, ax, sg };
}
export function ray(o, d, max = 200, skip) {
  let best = { t: max, col: null, n: null, hit: false };
  // พื้นดิน
  let pt = 0, stepT = 1.2; for (let t = stepT; t < max + stepT; t += stepT) {
    const tt = Math.min(t, max);
    if (o.y + d.y * tt < groundH(o.x + d.x * tt, o.z + d.z * tt)) { let a = pt, b = tt; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m < groundH(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } best = { t: b, col: null, n: [0, 1, 0], hit: true, ground: true }; break; }
    pt = tt; if (t > 60) stepT = 2.5;
  }
  let i = Math.floor(o.x / S), j = Math.floor(o.z / S); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
  let tx = Math.abs(d.x) < 1e-9 ? Infinity : ((d.x > 0 ? i + 1 : i) * S - o.x) / d.x, tz = Math.abs(d.z) < 1e-9 ? Infinity : ((d.z > 0 ? j + 1 : j) * S - o.z) / d.z;
  const ex = Math.abs(S / d.x), ez = Math.abs(S / d.z); stamp++; let t = 0;
  while (t < best.t) {
    const a = grid.get(key(i, j));
    if (a) for (const c of a) { if (c.off || c.s === stamp) continue; c.s = stamp; if (skip && skip(c)) continue; const h = slab(c, o, d, best.t); if (h && h.t < best.t && h.ax >= 0) { const n = [0, 0, 0]; n[h.ax] = h.sg; best = { t: h.t, col: c, n, hit: true }; } }
    if (tx < tz) { t = tx; tx += ex; i += si; } else { t = tz; tz += ez; j += sj; } if (!isFinite(t)) break;
  } return best;
}
const O = {}, D = {};
export function los(ax, ay, az, bx, by, bz) { O.x = ax; O.y = ay; O.z = az; const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; D.x = dx / l; D.y = dy / l; D.z = dz / l; return !ray(O, D, l - .2).hit; }
