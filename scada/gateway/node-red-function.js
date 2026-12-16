// Node-RED · node Function "Quy doi va gui Firebase"
// Dat sau node "Modbus-Read" (node-red-contrib-modbus):
//   Unit-Id 1, FC 3 (Read Holding Registers), Address 400, Quantity 32, Poll 10 s
//   Cong noi tiep: COM cua bo USB-RS485, 19200, 8 bit, Even, 1 stop, RTU
// Node nay co 2 dau ra, moi dau ra noi vao 1 node "http request"
//   (Method: "- set by msg.method -", URL de trong, Return: a parsed JSON object).
//   Dau ra 1: ghi so moi nhat (moi lan doc).  Dau ra 2: ghi lich su (5 phut/diem).

const DB = 'https://TEN-DU-AN-default-rtdb.asia-southeast1.firebasedatabase.app'; // doi theo du an
const SECRET = 'DAN-MA-BI-MAT-DATABASE-VAO-DAY'; // chi de tren may gateway, khong dua vao trang web

// thu tu trung bang kenh: [ten, D400 + vi tri, he so chia, dang lap]
// AI-01..AI-05 tu tram do dau ra AT-01. AI-11, AI-12 du phong: lap dau do thi doi false -> true.
const MAP = [
  ['ph_out', 0, 100, true], ['temp_out', 1, 10, true], ['cl', 2, 100, true], ['color', 3, 1, true],
  ['tss', 4, 10, true], ['q_out', 5, 100, true], ['do', 6, 100, true], ['ph_eq', 7, 100, true],
  ['orp', 8, 1, true], ['lv_eq', 9, 100, true], ['cod', 10, 10, false], ['nh4', 11, 100, false]
];

const r = msg.payload;                     // mang 32 so 16 bit, r[0] = D400
if (!Array.isArray(r) || r.length < 32) return null;
const s16 = x => (x > 32767 ? x - 65536 : x);
const u32 = (lo, hi) => (lo & 0xFFFF) + (hi & 0xFFFF) * 65536;

const fault = r[30];                       // D430: bit = kenh duoi 3,2 mA
const xa = r[31] ? 1 : 0;                  // D431: 1 = dang xa (bom cot loc chay >= 3 phut)
const v = {};
MAP.forEach(([id, i, k, on], bit) => {
  if (!on) return;
  v[id] = (fault >> bit) & 1 ? null : Math.round(s16(r[i]) / k * 100) / 100; // kenh loi -> null
});
const t = Date.now();
const now = {
  t, v, xa, fault,
  q_today: Math.round(u32(r[20], r[21]) / 100) / 10,   // D420-D421 lit -> m3
  q_yest: Math.round(u32(r[22], r[23]) / 100) / 10     // D422-D423
};

// ngay theo gio may gateway (gio Viet Nam)
const d = new Date(t), p2 = n => String(n).padStart(2, '0');
const day = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

const out1 = { method: 'PUT', url: `${DB}/scada/now.json?auth=${SECRET}`, payload: now };
let out2 = null;
const last = context.get('lastHist') || 0;
if (t - last >= 5 * 60 * 1000) {
  context.set('lastHist', t);
  out2 = { method: 'POST', url: `${DB}/scada/hist/${day}.json?auth=${SECRET}`, payload: { t, v, xa } };
}
node.status({ fill: fault ? 'yellow' : 'green', shape: 'dot', text: `${p2(d.getHours())}:${p2(d.getMinutes())} ${xa ? 'dang xa' : 'ngung xa'} pH ${v.ph_out} TSS ${v.tss}` });
return [out1, out2];
