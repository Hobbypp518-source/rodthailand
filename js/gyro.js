// ไจโร: เอียงเครื่องเพื่อหันกล้อง ใช้ค่ามุมเครื่อง (deviceorientation) แล้วคิดเฉพาะส่วนต่างจากครั้งก่อน จึงใช้ร่วมกับการลากนิ้วได้
const R = Math.PI / 180, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// มุม alpha beta gamma (หมุนรอบ Z แล้ว X' แล้ว Y'') เป็น quaternion จากแกนเครื่องไปแกนโลก
const quat = (a, b, g) => { const z = a * R / 2, x = b * R / 2, y = g * R / 2; return mul(mul([0, 0, Math.sin(z), Math.cos(z)], [Math.sin(x), 0, 0, Math.cos(x)]), [0, Math.sin(y), 0, Math.cos(y)]); };
const angle = () => ((screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : window.orientation || 0) % 360 + 360) % 360;
export const gyro = { on: false, live: false, denied: false };
let prev = null, pa = -1, pt = 0, cb = null;
export const resetGyro = () => { prev = null; };
// ส่วนต่างระหว่างสองท่า: [หันซ้าย, เงยขึ้น] หน่วยเรเดียน
export function delta(q0, q1, scr) {
  const d = mul([-q0[0], -q0[1], -q0[2], q0[3]], q1), s = d[3] < 0 ? -1 : 1, v = Math.hypot(d[0], d[1], d[2]), k = v < 1e-9 ? 2 * s : 2 * Math.atan2(v, d[3] * s) / v * s, w = [d[0] * k, d[1] * k, d[2] * k];
  const c = Math.cos(scr * R), n = Math.sin(scr * R), up = w[0] * n + w[1] * c, right = w[0] * c - w[1] * n;
  // แกนตั้งของโลกในแกนเครื่อง: หันตัวได้ถูกทิศไม่ว่าจะถือเครื่องตั้งหรือเอน
  const [x, y, z, r] = q1, g = [2 * (x * z - r * y), 2 * (y * z + r * x), 1 - 2 * (x * x + y * y)], yaw = w[0] * g[0] + w[1] * g[1] + w[2] * g[2];
  return [Math.sign(yaw) * Math.min(Math.abs(yaw) * 1.4, Math.hypot(up, w[2])), right];
}
function onMove(e) {
  if (e.alpha === null || e.beta === null || e.gamma === null) return; gyro.live = true; const q = quat(e.alpha, e.beta, e.gamma), a = angle(), t = performance.now(), dt = Math.min(.1, (t - pt) / 1000);
  if (prev && a === pa && t - pt < 250 && cb) { let [y, p] = delta(prev, q, a); const m = Math.hypot(y, p); if (m < .5) { const s = Math.min(1, m / Math.max(.004, dt) / .035); cb(y * s, p * s); } }
  prev = q; pa = a; pt = t;
}
export const stopGyro = () => { removeEventListener('deviceorientation', onMove); gyro.on = gyro.live = false; prev = null; };
// ต้องเรียกจากการแตะของผู้เล่น เพราะ iPhone จะถามอนุญาต คืนค่า 'ok' | 'denied' | 'tap' | 'none'
export async function startGyro(f) {
  cb = f; if (!('DeviceOrientationEvent' in window)) return 'none';
  if (typeof DeviceOrientationEvent.requestPermission === 'function') { try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') { gyro.denied = true; return 'denied'; } } catch { return 'tap'; } } // tap: iPhone ไม่นับว่าเป็นการแตะ ให้แตะปุ่มอีกครั้ง
  gyro.denied = false; if (!gyro.on) { addEventListener('deviceorientation', onMove); gyro.on = true; } prev = null;
  for (let i = 0; i < 15 && !gyro.live; i++) await new Promise(r => setTimeout(r, 100)); if (gyro.live) return 'ok'; stopGyro(); return 'none';
}
