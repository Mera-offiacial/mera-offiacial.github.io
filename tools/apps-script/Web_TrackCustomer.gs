/**
 * Mera — สถานะพัสดุในหน้า "ออเดอร์ของฉัน" (ฝั่งลูกค้า)
 * ------------------------------------------------------------
 * อ่านแท็บ Tracking (ที่ trSync ดึงจาก 17TRACK ไว้แล้ว) แล้วแนบไปกับออเดอร์ที่หน้าเว็บขออยู่เดิม
 *   order.shipments[].track = { status, sub, at, since, events: [{ t, l, at }] }
 * อ่านอย่างเดียว: ไม่เขียนชีต · ไม่เรียก 17TRACK (ไม่ใช้โควตา) · ไม่ส่ง LINE · ไม่แตะ Received At / Eligible At
 * แนบเฉพาะออเดอร์ที่ระบบเดิมตรวจสิทธิ์แล้วว่าเป็นของลูกค้าคนนั้น
 *
 * ติดตั้ง (โปรเจกต์ "Inventory + GB") · ไม่ต้องแก้ไฟล์เดิม
 *   1) เพิ่มไฟล์ใหม่ชื่อ Web_TrackCustomer (ต้องอยู่ใต้ Web_Order.gs) → วางโค้ดนี้ → Save
 *   2) Run trcTest → ต้องขึ้น "พร้อมใช้"
 *   3) Deploy → Manage deployments → Edit → New version (ห้าม New deployment)
 * ปิดทันที: ตั้ง Script Property TRC_OFF = 1 (หน้าเว็บกลับไปแสดงแบบเดิม)
 */
var TRC_HOOKED = false;
(function () {
  if (typeof webRoute_ !== 'function') return;
  var orig = webRoute_;
  webRoute_ = function (b) {   // eslint-disable-line no-func-assign
    var r = orig(b);
    if (!b || !/^(order|myOrders|confirmReceived|reportIssue)$/.test(String(b.action)) || !r || !r.ok) return r;
    try { trcAttach_(r.orders || (r.order ? [r.order] : [])); } catch (e) { console.warn('trcAttach_ ' + e); }   // พังตรงนี้ = หน้าออเดอร์ยังใช้ได้แบบเดิม
    return r;
  };
  TRC_HOOKED = true;
})();

function trcNorm_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function trcNums_(s) { return String(s || '').split(/[,\s]+/).map(trcNorm_).filter(Boolean); }
function trcMs_(v) { var t = v instanceof Date ? v.getTime() : Date.parse(v); return isFinite(t) ? t : 0; }

/** แนบสถานะให้ออเดอร์ (แก้ในตัว) · จับคู่ทั้งเลขพัสดุและเลขออเดอร์ */
function trcAttach_(orders) {
  if (PropertiesService.getScriptProperties().getProperty('TRC_OFF') === '1') return;
  var need = orders.filter(function (o) { return o && !o.received && ((o.shipments || []).length || o.tracking); });
  if (!need.length) return;
  var sh = webSS_().getSheetByName('Tracking'); if (!sh || sh.getLastRow() < 2) return;
  var H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), n = sh.getLastRow() - 1, ix = {};
  H.forEach(function (h, i) { ix[h] = i; });
  ['Tracking', 'Orders', 'Status', 'Sub Status', 'Registered At', 'Last Event At', 'Events JSON'].forEach(function (h) { if (!(h in ix)) throw new Error('แท็บ Tracking ไม่มีคอลัมน์ ' + h); });
  var evCol = ix['Events JSON'], rows = sh.getRange(2, 1, n, evCol).getValues(), by = {};   // ยังไม่อ่านคอลัมน์ Events (ข้อความยาว)
  if (ix['Registered At'] > evCol || ix['Last Event At'] > evCol || ix.Status > evCol || ix.Orders > evCol) throw new Error('ลำดับคอลัมน์แท็บ Tracking เปลี่ยน');
  rows.forEach(function (r, i) { by[trcNorm_(r[ix.Tracking])] = { r: r, row: i + 2 }; });
  var RANK = { NotFound: 1, InfoReceived: 2, InTransit: 3, OutForDelivery: 4, Delivered: 5 };   // อื่น ๆ = มีปัญหา ให้ขึ้นก่อน
  var get = function (id, trk) {
    var best = null;   // หลายเลขในร้านเดียว → ใช้กล่องที่มีปัญหา หรือช้าที่สุด
    trcNums_(trk).forEach(function (t) {
      var x = by[t]; if (!x || String(x.r[ix.Orders]).split(',').map(function (s) { return s.trim(); }).indexOf(String(id)) < 0) return;
      var k = RANK[String(x.r[ix.Status])] || 0; if (!best || k < best.k) best = { x: x, k: k };
    });
    if (!best) return null;
    var r = best.x.r, ev = [];
    try { ev = JSON.parse(sh.getRange(best.x.row, evCol + 1).getValue() || '[]'); } catch (e) {}
    return { status: String(r[ix.Status] || 'NotFound'), sub: String(r[ix['Sub Status']] || ''), at: trcMs_(r[ix['Last Event At']]), since: trcMs_(r[ix['Registered At']]),
      events: ev.map(function (e) { return { t: String(e.t || ''), l: String(e.l || ''), at: trcMs_(e.at) }; }) };
  };
  need.forEach(function (o) {
    (o.shipments || []).forEach(function (s) { var k = s && s.tracking && get(o.id, s.tracking); if (k) s.track = k; });
    if (!(o.shipments || []).length && o.tracking) { var k = get(o.id, o.tracking); if (k) o.track = k; }
  });
}

/** ตรวจก่อน Deploy · ไม่แสดงข้อมูลลูกค้า ไม่แก้อะไร */
function trcTest() {
  if (!TRC_HOOKED) return console.log('⚠️ ยังต่อกับ webRoute_ ไม่ได้ · ไฟล์นี้ต้องอยู่ใต้ Web_Order.gs');
  var sh = webSS_().getSheetByName('Tracking');
  if (!sh || sh.getLastRow() < 2) return console.log('⚠️ ไม่พบข้อมูลในแท็บ Tracking · Run trSync ก่อน');
  var H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), r = sh.getRange(2, 1, 1, H.length).getValues()[0];
  var o = { id: String(r[H.indexOf('Orders')]).split(',')[0].trim(), shipments: [{ tracking: r[H.indexOf('Tracking')] }] };
  trcAttach_([o]);
  console.log(o.shipments[0].track ? '✅ พร้อมใช้ · ' + o.id + ' = ' + o.shipments[0].track.status + ' · Deploy เป็น New version ได้เลย' : '⚠️ อ่านสถานะไม่ได้ · เช็กคอลัมน์ในแท็บ Tracking หรือ TRC_OFF');
}
