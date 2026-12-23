// ย้ายเซฟระหว่างเครื่อง/เว็บ: รวม rodthai-save-2 กับ rodthai-opt เป็น JSON ก้อนเดียว
// ไฟล์เซฟอาจมาจากคนอื่น จึงตรวจทุกค่าก่อนรับ: ตัวเลขต้องเป็นตัวเลข ไอเทมต้องมีจริง ข้อความห้ามมีอักขระที่กลายเป็น HTML
import { I, BP } from './data.js';
import { LANDS } from './lands.js';
import { VT } from './vehicles.js';
export const KS = 'rodthai-save-2', KO = 'rodthai-opt';
export const pack = (save, opt) => JSON.stringify({ app: 'rodthai', format: 1, at: new Date().toISOString(), [KS]: save || null, [KO]: opt || null });

const num = (v, d = 0, lo = -1e9, hi = 1e9) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, arr = v => Array.isArray(v) ? v : [], has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const item = k => typeof k === 'string' && has(I, k) ? k : null;
const items = o => { const r = {}; for (const k in obj(o) || {}) if (item(k) && num(o[k]) > 0) r[k] = num(o[k], 0, 0, 1e6); return r; };
const itemsN = o => obj(o) ? items(o) : null, xyz = o => obj(o) && [o.x, o.y, o.z].every(v => typeof v === 'number' && isFinite(v)) ? { x: o.x, y: o.y, z: o.z } : null;
// เดินทั้งก้อน: กันคีย์อันตราย ข้อความแปลกปลอม และโครงสร้างที่ลึกหรือใหญ่ผิดปกติ
function scan(v, d, c) {
  if (++c.n > 600000 || d > 14) throw Error('ไฟล์ใหญ่หรือซับซ้อนผิดปกติ');
  if (typeof v === 'string') { if (v.length > 200 || /[<>&"'`\\]/.test(v)) throw Error('พบข้อความที่ไม่ปลอดภัยในไฟล์'); return; }
  if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (['__proto__', 'constructor', 'prototype'].includes(k) || k.length > 60 || /[<>&"'`\\]/.test(k)) throw Error('พบข้อความที่ไม่ปลอดภัยในไฟล์'); scan(v[k], d + 1, c); }
}
function world(w) {
  if (!obj(w)) return null; const ids = a => arr(a).filter(i => Number.isInteger(i) && i >= 0), r = { ...(w.m === 2 ? { m: 2 } : {}) };
  r.box = arr(w.box).filter(b => Array.isArray(b) && Number.isInteger(b[0]) && b[0] >= 0).map(b => [b[0], itemsN(b[1]), ...b.slice(2, 4).map(v => typeof v === 'number' ? v : null)]);
  r.claim = ids(w.claim); r.clear = arr(w.clear).filter(c => Array.isArray(c) && Number.isInteger(c[0]) && c[0] >= 0).map(c => [c[0], num(c[1], 1)]);
  r.pieces = arr(w.pieces).filter(p => obj(p) && typeof p.i === 'string' && has(BP, p.i) && xyz(p)).map(p => { const q = { i: p.i, x: p.x, y: p.y, z: p.z, r: num(p.r, 0, 0, 3) | 0, l: num(p.l, 0, 0, 5), h: num(p.h, 1, 1, 1e6) }; if (obj(p.t)) q.t = items(p.t); for (const k of ['w', 'g', 'a', 'o']) if (typeof p[k] === 'number' && p[k] >= 0) q[k] = p[k]; return q; });
  r.cars = arr(w.cars).filter(Array.isArray).map(c => [num(c[0], 0, 0, VT.length - 1) | 0, num(c[1]), num(c[2]), num(c[3]), num(c[4], 1, 0, 1e5), num(c[5], 0, 0, 1e4), itemsN(c[6]), ...c.slice(7, 10).map((v, i) => i === 1 && Array.isArray(v) ? v.slice(0, 3).map(n => num(n)) : typeof v === 'number' || typeof v === 'boolean' ? v : null)]);
  r.camps = arr(w.camps).map(c => num(c)); r.boss = {}; for (const k in obj(w.boss) || {}) { const b = obj(w.boss[k]); r.boss[k] = b ? { d: num(b.d), ...(b.k ? { k: 1 } : {}) } : null; } r.doors = ids(w.doors); return r;
}
const at = h => Array.isArray(h) && h.length === 3 && h.every(v => typeof v === 'number' && Math.abs(v) < 4000) ? { h: h.slice() } : {}, name = (v, d) => typeof v === 'string' && v ? v.slice(0, 30) : d;
function town(t) {
  if (!obj(t) || !LANDS.some(l => l.id === t.land) || !at([t.x, t.y, t.z]).h) return null; const b = {}; for (const k of ['house', 'tfarm', 'market', 'clinic', 'watch', 'well']) if (obj(t.b) && num(t.b[k]) > 0) b[k] = num(t.b[k], 0, 0, 99) | 0; const k = obj(t.task);
  return { land: t.land, x: t.x, y: t.y, z: t.z, name: name(t.name, 'ชุมชนรอดไทย').slice(0, 24), bond: num(t.bond, 0, 0, 1e6), day: num(t.day, 1, 1, 1e5), food: num(t.food, 0, 0, 1e6), cash: num(t.cash, 0, 0, 1e7), b, task: k && item(k.i) ? { d: num(k.d), i: k.i, n: num(k.n, 1, 1, 999), ok: k.ok ? 1 : 0 } : null, people: arr(t.people).filter(obj).slice(0, 30).map(r => ({ look: num(r.look, 1, 0, 11) | 0, name: name(r.name, 'เพื่อน'), skin: typeof r.skin === 'string' ? r.skin : null, gun: item(r.gun) && ['gun', 'melee'].includes(I[r.gun].cat) ? r.gun : 'pistol', rel: num(r.rel, 0, 0, 100), td: num(r.td), gd: num(r.gd), ...(typeof r.hurt === 'number' ? { hurt: num(r.hurt) } : {}) })) };
}
const PN = { hp: 100, food: 82, water: 78, stam: 100, warm: 100, inf: 0, infW: 0, bleed: 0, money: 150, rep: 0, wet: 0, kit: 1 }, BK = ['zed', 'bandit', 'loot', 'give'];
export function cleanSave(s) {
  if (!obj(s) || s.v !== 2 || !obj(s.p)) throw Error('ไม่ใช่เซฟของเกมนี้'); if (!LANDS.some(l => l.id === s.land)) throw Error('ไม่รู้จักประเทศในเซฟนี้'); scan(s, 0, { n: 0 });
  const a = s.p, p = {}; for (const k in a) { if (k in PN) { if (a[k] !== undefined) p[k] = typeof a[k] === 'boolean' ? a[k] : num(a[k], PN[k]); } }
  if (!(p.hp > 0)) p.hp = 60; p.inv = items(a.inv); p.mags = {}; for (const k in obj(a.mags) || {}) if (item(k)) p.mags[k] = num(a.mags[k], 0, 0, 1000); p.hot = Array.from({ length: 8 }, (_, i) => item(arr(a.hot)[i])); p.cur = item(a.cur); p.wear = {}; for (const k in obj(a.wear) || {}) if (['vest', 'helm', 'bag', 'coat'].includes(k)) p.wear[k] = item(a.wear[k]) && I[a.wear[k]].slot === k ? a.wear[k] : null;
  p.stats = {}; for (const k in obj(a.stats) || {}) p.stats[k] = num(a.stats[k]); p.spawn = xyz(a.spawn); if ('light' in a) p.light = !!a.light; if ('skin' in a) p.skin = typeof a.skin === 'string' ? a.skin : null; if ('showGear' in a) p.showGear = !!a.showGear;
  const q = obj(s.quest) || {}, b = obj(q.b), quest = { i: num(q.i, 0, 0, 99) | 0, p: num(q.p), b: null }; if (b && BK.includes(b.k) && typeof b.t === 'string' && (b.k !== 'give' || item(b.item))) { quest.b = { k: b.k, ...(b.k === 'give' ? { item: b.item } : {}), n: num(b.n, 1, 1, 1e4), t: b.t, m: num(b.m, 0, 0, 1e5), p: num(b.p) }; if (b.ok) quest.b.ok = b.ok === true ? true : 1; }
  const worlds = {}; for (const L of LANDS) { const w = world((obj(s.worlds) || {})[L.id]); if (w) worlds[L.id] = w; }
  const r = { v: 2, land: s.land, ci: num(s.ci, 0, 0, 3) | 0, day: num(s.day, 1, 1, 1e5), hour: num(s.hour, 8, 0, 24), wx: typeof s.wx === 'string' ? s.wx : 'clear', diff: num(s.diff, 1, 0, 2) | 0, kills: num(s.kills, 0, 0), p, pos: Array.isArray(s.pos) && s.pos.length === 3 && s.pos.every(v => typeof v === 'number' && Math.abs(v) < 4000) ? s.pos.slice() : null, cy: num(s.cy), car: Number.isInteger(s.car) && s.car >= 0 && worlds[s.land] && s.car < worlds[s.land].cars.length ? s.car : null, quest, worlds };
  if (typeof s.horde === 'number') r.horde = s.horde; if (obj(s.gift)) r.gift = items(s.gift);
  if (obj(s.team)) r.team = { p: arr(s.team.p).filter(obj).slice(0, 20).map(m => ({ look: num(m.look, 1, 0, 11) | 0, name: typeof m.name === 'string' ? m.name.slice(0, 30) : 'เพื่อน', skin: typeof m.skin === 'string' ? m.skin : null, gun: item(m.gun) && ['gun', 'melee'].includes(I[m.gun].cat) ? m.gun : 'm4', hp: num(m.hp, 260, 1, 260), ...(Array.isArray(m.m) ? { m: [0, 1, 2].map(i => num(m.m[i], 0, 0, 1e6)) } : {}), ...at(m.h) })), q: arr(s.team.q).filter(k => k === 'dog' || k === 'cat').slice(0, 4), ...(Array.isArray(s.team.qt) ? { qt: s.team.qt.filter(p => obj(p) && (p.k === 'dog' || p.k === 'cat')).slice(0, 20).map(p => ({ k: p.k, n: name(p.n, 'เพื่อนสี่ขา'), v: num(p.v, 0, 0, 9) | 0, ...at(p.h) })) } : {}) };
  if ('town' in s) r.town = town(s.town); if ('back' in s) { const b = obj(s.back); r.back = b && LANDS.some(l => l.id === b.land) && at(b.pos).h ? { land: b.land, ci: num(b.ci, 0, 0, 3) | 0, pos: at(b.pos).h, cy: num(b.cy) } : null; } if (s.arr === 'air') r.arr = 'air';
  return r;
}
export function cleanOpt(o) { if (!obj(o)) return null; const r = {}, R = { q: [0, 2], sens: [.3, 2.5], vol: [0, 1], diff: [0, 2], fp: [0, 1], bs: [.8, 1.25], gy: [0, 2], gs: [.3, 3] }; for (const k in R) if (typeof o[k] === 'number' && isFinite(o[k])) r[k] = num(o[k], 0, ...R[k]); if (typeof o.noAs === 'boolean') r.noAs = o.noAs; return r; }
export function read(text) {
  if (text.length > 8e6) throw Error('ไฟล์ใหญ่เกินไป'); let d; try { d = JSON.parse(text.trim().replace(/^\uFEFF/, '')); } catch { throw Error('อ่านไม่ได้ ข้อความอาจคัดลอกมาไม่ครบ'); }
  if (obj(d) && d.v === 2 && d.p) d = { [KS]: d }; if (!obj(d) || !has(d, KS) && !has(d, KO)) throw Error('ไม่ใช่เซฟของเกมนี้');
  const save = d[KS] ? cleanSave(d[KS]) : null, opt = cleanOpt(d[KO]); if (!save && !opt) throw Error('ในไฟล์ไม่มีข้อมูลเซฟ'); return { save, opt };
}
