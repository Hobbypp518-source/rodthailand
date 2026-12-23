// ชุมชนของผู้เล่น: ก่อตั้ง หาคนมาอยู่ (รวมทีมสูงสุด 30) สร้างอาคาร สานสัมพันธ์เพื่อเพิ่มความมั่นคง 1–10
// ทุก 1 ระดับพาคนและสัตว์ออกรบเพิ่มได้อย่างละ 1 (พื้นฐาน 10 สูงสุด 20)
import { G, rnd, irnd, pick, dist2, clamp } from './util.js';
import { support, groundH, overlap } from './phys.js';
import { I } from './data.js';
import { buildings, poiAt, bldAt } from './world.js';
import { addHuman } from './ai.js';
import { team, addPal, wearPal, teamCap } from './pals.js';
import { place, remove, canPay, pay } from './build.js';
import { snd } from './sound.js';
export const RAD = 55, TH = [0, 60, 160, 300, 480, 700, 960, 1260, 1600, 1980, 2400], FOUND = { wood: 20, nail: 20 }, FEE = 500;
export const TB = { house: 'house', tfarm: 'tfarm', market: 'market', clinic: 'clinic', watch: 'watch', well: 'well' };
G.town = null; const P = () => G.player, here = () => G.town && G.town.land === G.land.id;
export const level = () => { let l = 0; if (G.town) while (l < 10 && G.town.bond >= TH[l + 1]) l++; return l; }; G.townLv = level;
export const nearTown = (x, z, r = RAD) => here() && Math.hypot(x - G.town.x, z - G.town.z) < r; G.nearTown = nearTown;
export const count = k => G.town ? (G.town.b || {})[k] || 0 : 0, popCap = () => Math.min(30, 10 + count('house') * 5), pop = () => team.length + (G.town ? G.town.people.length : 0);
G.roomLeft = () => pop() < popCap();
export const newbie = () => ({ rel: 0, td: 0, gd: 0 });
// นับอาคารในเขต (อาคารร้างที่ยึดไว้นับเป็นบ้านพักด้วย)
export function recount() { if (!here()) return; const b = {}; for (const p of G.pieces) if (TB[p.id] && nearTown(p.x, p.z)) b[p.id] = (b[p.id] || 0) + 1; for (const h of buildings) if (h.claimed && nearTown(h.x, h.z)) b.house = (b.house || 0) + 1; G.town.b = b; }
const bondUp = n => { const a = level(); G.town.bond += n; const b = level(); if (b > a) { snd('quest'); G.msg(`ความมั่นคงของชุมชนขึ้นเป็นระดับ ${b}! พาคนและสัตว์ออกรบได้ ${10 + b}`, 'good'); } };
export function whyNot() { const p = P().pos, s = poiAt(p.x, p.z, 30); if (G.car) return 'ลงจากรถก่อน'; if (G.inB || bldAt(p.x, p.y + 1, p.z)) return 'ออกมายืนบนลานโล่งก่อน'; if (s && (s.safe || s.bandit)) return 'ใกล้ชุมชนอื่นหรือรังโจรเกินไป'; if (G.zombies.some(z => !z.dead && dist2(z.pos, p) < 25)) return 'มีซอมบี้อยู่ใกล้ กำจัดก่อน'; if (P().money < FEE || !canPay(FOUND)) return 'ต้องมีเงิน 500 ฿ ไม้ 20 ตะปู 20'; return ''; }
export function found() {
  const w = whyNot(); if (w) return G.msg(w, 'bad'); const p = P().pos; let q = null; for (let t = 0; t < 40 && !q; t++) { const a = t * 2.4, d = 2.4 + t * .08, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = groundH(x, z); if (y > .5 && Math.abs(y - p.y) < 1.2 && !overlap(x - .8, y + .3, z - .8, x + .8, y + 2.5, z + .8)) q = { x, y, z }; } if (!q) return G.msg('หาที่ตั้งเสาธงไม่ได้ ขยับไปที่โล่งกว่านี้', 'bad');
  pay(FOUND); P().money -= FEE; const o = G.town; if (o) for (const c of G.pieces.filter(c => c.id === 'thall')) remove(c); clearRes(); G.town = o ? Object.assign(o, { land: G.land.id, ...q, b: {} }) : { land: G.land.id, ...q, name: 'ชุมชนรอดไทย', bond: 0, day: G.day, food: 10, cash: 0, people: [], b: {}, task: null }; place('thall', q.x, q.y, q.z, 0); recount(); snd('quest'); G.msg(o ? 'ย้ายชุมชนมาที่นี่แล้ว ทุกคนย้ายตามมาด้วย' : 'ก่อตั้งชุมชนแล้ว! สร้างบ้านพักและชวนคนมาอยู่ได้เลย', 'good');
}
export const rename = s => { const n = s.replace(/[<>&"'`\\]/g, '').trim().slice(0, 24); if (n && G.town) G.town.name = n; };
// ---------- คน ----------
export function settle(o, m) { if (!G.town) return G.msg('ยังไม่มีชุมชน ก่อตั้งได้ในแท็บชุมชน', 'bad'), false; if (pop() >= popCap()) return G.msg(popCap() < 30 ? `ที่พักเต็ม (${popCap()} คน) สร้างบ้านพักเพิ่มในเขตชุมชน` : 'ชุมชนเต็มแล้ว (30 คน)', 'bad'), false; G.town.people.push({ look: o.look, name: o.name, skin: o.skin || null, gun: o.gun, ...(m || newbie()) }); return true; }
export function invite(h) { const ok = settle({ look: h.look ?? irnd(1, 11), name: h.name, gun: h.w0 || h.gun || pick(['pistol', 'machete', 'shotgun']) }); if (!ok) return false; h.gone = true; h.joined = 1; bondUp(5); G.stat('join'); snd('quest'); G.msg(`${h.name} ย้ายไปอยู่ชุมชนของคุณแล้ว (${pop()}/${popCap()})`, 'good'); return true; } G.invite = invite;
export function toTown(a) { const i = team.indexOf(a); if (i < 0 || !G.town) return; team.splice(i, 1); G.town.people.push({ look: a.look, name: a.name, skin: a.skin || null, gun: a.w0, ...a.mb }); a.gone = true; G.msg(`${a.name} กลับไปอยู่ชุมชน`); }
export function toTeam(r) { if (!here() || dist2(P().pos, G.town) > 150) return G.msg('ต้องอยู่ที่ชุมชนก่อนจึงจะเรียกคนออกรบได้', 'bad'); if (r.hurt === G.day) return G.msg(`${r.name} บาดเจ็บอยู่ พักถึงพรุ่งนี้`, 'bad'); if (team.length >= teamCap()) return G.msg(`ออกรบได้สูงสุด ${teamCap()} คน เพิ่มความมั่นคงเพื่อพาไปได้มากขึ้น`, 'bad'); const L = G.town.people, i = L.indexOf(r); if (i < 0) return; L.splice(i, 1); const p = r.a && r.a.pos.clone(); if (r.a) r.a.gone = true; const a = addPal(r); a.mb = { rel: r.rel, td: r.td, gd: r.gd }; if (p) a.pos.copy(p); snd('quest'); G.msg(`${r.name} ออกรบกับคุณ (${team.length}/${teamCap()})`, 'good'); }
const SAY = ['ขอบคุณที่แวะมาคุยนะ อยู่ที่นี่แล้วอุ่นใจขึ้นเยอะ', 'เมื่อคืนหลับสนิทเป็นครั้งแรกในรอบเดือน', 'ถ้าต้องออกไปข้างนอกเมื่อไหร่ เรียกฉันได้เลย', 'พวกเราช่วยกันเฝ้ายามอยู่ ไม่ต้องห่วง', 'อยากให้มีบ้านพักเพิ่ม จะได้ชวนคนอื่นมาอยู่ด้วยกัน', 'วันนี้กับข้าวอร่อยมาก ใครทำไม่รู้'];
export function chat(m, name) { if (!G.town) return 'ถ้ามีชุมชนเป็นของตัวเองก็คงดีนะ'; if (m.td === G.day) return 'วันนี้เราคุยกันแล้ว พรุ่งนี้ค่อยแวะมาใหม่นะ'; m.td = G.day; m.rel = Math.min(100, m.rel + 4); bondUp(4); return pick(SAY); }
export const giftable = id => ['food', 'med', 'val'].includes(I[id].cat) && !['dirty', 'rawmeat'].includes(id) && P().inv[id] > 0;
export function gift(m, id, name) { if (!G.town) return G.msg('ต้องมีชุมชนก่อน', 'bad'); if (m.gd === G.day) return G.msg(`วันนี้ให้ของ${name}ไปแล้ว`, 'bad'); if (!giftable(id) || !G.take(id, 1)) return; m.gd = G.day; const n = clamp(Math.round(I[id].price * .04) + 4, 4, 15); m.rel = Math.min(100, m.rel + n); bondUp(n); snd('coin'); G.msg(`${name} ชอบ${I[id].name}มาก ความสัมพันธ์ +${n}`, 'good'); }
export const foods = () => Object.keys(P().inv).filter(k => I[k].cat === 'food' && !['dirty', 'rawmeat'].includes(k)).reduce((s, k) => s + P().inv[k], 0);
export function donate() { let n = 0; for (const k of Object.keys(P().inv)) if (I[k].cat === 'food' && !['dirty', 'rawmeat'].includes(k)) { const c = P().inv[k]; if (G.take(k, c)) n += c; } if (!n) return G.msg('ไม่มีอาหารในกระเป๋า', 'bad'); G.town.food += n; bondUp(Math.min(20, n)); snd('coin'); G.msg(`เก็บอาหารเข้าคลังชุมชน ${n} หน่วย`, 'good'); }
export const collect = () => { const c = G.town.cash; if (!c) return; G.town.cash = 0; P().money += c; snd('coin'); G.msg(`รับรายได้ชุมชน ${c} ฿`, 'good'); };
// งานประจำวัน
export function task() { const t = G.town; if (!t.task || t.task.d !== G.day) { const [i, n] = pick([['wood', 20], ['nail', 25], ['cloth', 8], ['scrap', 12], ['bandage', 4], ['water', 6], ['stone', 14], ['fuel', 8]]); t.task = { d: G.day, i, n, ok: 0 }; } return t.task; }
export function giveTask() { const t = task(); if (t.ok) return; if ((P().inv[t.i] || 0) < t.n) return G.msg('ของยังไม่ครบ', 'bad'); G.take(t.i, t.n); t.ok = 1; P().money += 200; bondUp(30); snd('quest'); G.msg('ชาวชุมชนขอบคุณมาก ได้ 200 ฿', 'good'); }
// ---------- รายวัน ----------
function daily() { const t = G.town, n = t.people.length, k = b => Math.min(2, count(b)); let hungry = 0, days = 0; while (t.day < G.day && days < 30) { t.day++; days++; t.food += k('tfarm') * 10; if (t.food >= n) { t.food -= n; bondUp(n * 2); for (const r of t.people) r.rel = Math.min(100, r.rel + 1); } else { t.food = 0; hungry = 1; } t.cash += k('market') * (40 + n * 6); bondUp(k('well') * 5 + k('clinic') * 6 + k('watch') * 8 + k('market') * 4); } t.day = G.day; if (days && n) G.after(3, () => G.msg(hungry ? `${t.name}: อาหารไม่พอ ความสัมพันธ์ไม่เพิ่ม ช่วยบริจาคอาหาร` : `${t.name}: ทุกคนอยู่ดี อาหารเหลือ ${t.food}${t.cash ? ` รายได้รอรับ ${t.cash} ฿` : ''}`, hungry ? 'bad' : 'good')); }
// ---------- ชาวชุมชนที่เดินอยู่ในเขต ----------
const clearRes = () => { if (G.town) for (const r of G.town.people) { if (r.a) r.a.gone = true; r.a = null; } };
G.resDown = a => { const r = a.res; a.gone = true; if (!r) return; r.hurt = G.day; r.a = null; G.msg(`${r.name} บาดเจ็บ ต้องพักถึงพรุ่งนี้`, 'bad'); };
function spawnRes(r) { const t = G.town; for (let k = 0; k < 14; k++) { const a = rnd(6.28), d = rnd(4, 20), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, y = support(x, z, .3, groundH(x, z) + .5); if (groundH(x, z) < .4 || overlap(x - .4, y + .3, z - .4, x + .4, y + 1.6, z + .4)) continue; const gun = I[r.gun] && I[r.gun].cat === 'gun', h = addHuman('npc', 'res', x, z, y, { look: r.look, name: r.name, gun: gun ? r.gun : null, mel: gun ? null : r.gun, res: r, seen: -99 }); if (r.skin) wearPal(h, r.skin); r.a = h; return; } }
let tt = 0; export function upTown(dt) {
  if ((tt -= dt) > 0 || !G.town) return; tt = .5; const t = G.town; if (t.day < G.day) daily(); if (!here()) return; recount(); const d = dist2(P().pos, t), max = G.q ? 30 : 14; if (d > 165) return clearRes(); if (d > 125) return; let n = 0; for (const r of t.people) { if (r.a && r.a.gone) r.a = null; if (r.hurt === G.day) continue; if (++n > max) break; if (!r.a) { spawnRes(r); break; } }
}
export const saveTown = () => { const t = G.town; if (!t) return null; const { people, ...o } = t; return { ...o, people: people.map(({ a, ...r }) => r) }; };
export function loadTown(s) { G.town = s ? { ...s, people: s.people.map(r => ({ ...r })) } : null; if (here() && !G.pieces.some(p => p.id === 'thall')) place('thall', G.town.x, G.town.y, G.town.z, 0); recount(); }
