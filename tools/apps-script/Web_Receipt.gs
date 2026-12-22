/**
 * Mera — กดรับของใน LINE (22 ธ.ค. 2026)
 * ------------------------------------------------------------
 * ลูกค้ากดปุ่มในแชท LINE → ระบบบันทึก "ได้รับของแล้ว" รายร้านให้ทันที ไม่ต้องเปิดเว็บ
 * ใช้คำสั่ง confirmReceived / order เดิมของ Web_Order.gs (ไม่ได้เขียนสถานะเอง)
 *
 * ติดตั้ง (โปรเจกต์ "Inventory + GB")
 *   1) วางไฟล์นี้เป็นไฟล์ใหม่ชื่อ Web_Receipt
 *   2) ในฟังก์ชัน doPost(e) ใส่เป็นบรรทัดแรก:
 *        if (rcpWebhook_(e)) return ContentService.createTextOutput('OK');
 *   3) การ์ด "จัดส่งแล้ว" ที่ส่งให้ลูกค้า: เปลี่ยน footer ของ bubble เป็น
 *        footer: rcpFooter_(orderId, brand, lineUserId)
 *   4) Deploy → Manage deployments → Edit → New version (ห้าม New deployment)
 *   5) ทดสอบก่อน: ใส่เลขออเดอร์ของทีมใน rcpTest() แล้ว Run · ส่งการ์ดเข้า LINE ของเจ้าของออเดอร์นั้น
 *   6) พร้อมเปิดข้อความถามอัตโนมัติ: Run rcpSetup() 1 ครั้ง
 *
 * โควตา LINE: การ์ดตอนส่งของเป็นข้อความเดิมที่ส่งอยู่แล้ว · คำตอบหลังลูกค้ากด = reply ไม่นับโควตา
 *             ข้อความถาม = push นับ 1 ต่อคน (หลายร้านรวมเป็นการ์ดเลื่อนข้อความเดียว)
 * ปิดได้ทันที: ตั้ง RCP.ASK = false (หยุดถาม) · ปุ่มบนการ์ดเก่ายังใช้ได้
 */
var RCP = {
  ASK: true,          // ส่งข้อความถามอัตโนมัติ
  ASK_DAYS: 2,        // ถามครั้งแรกกี่วันหลังแบรนด์ส่งของ
  AGAIN_DAYS: 2,      // ถามซ้ำ / ลูกค้ากด "ยังไม่ได้รับ" → ถามใหม่อีกกี่วัน
  MAX_ASKS: 2,        // ถามไม่เกินกี่ครั้งต่อร้านต่อออเดอร์
  MAX_AGE_DAYS: 14,   // ออเดอร์เก่ากว่านี้ไม่ถาม
  HOURS: [10, 20],    // ส่งเฉพาะ 10:00–19:59
  TAB: 'Receipt Asks',
  SITE: 'https://meraofficial.co/',
  TZ: 'Asia/Bangkok',
};
var RCP_HEADS = ['Key', 'Order ID', 'Brand', 'LINE User ID', 'First Seen', 'Asks', 'Next Ask', 'Last Action', 'Updated'];
var RCP_DAY = 86400000;

/* ---------- webhook: ลูกค้ากดปุ่ม ---------- */
/** คืน true เมื่อ body นี้มีแต่ปุ่มของไฟล์นี้ (doPost เดิมไม่ต้องทำต่อ) */
function rcpWebhook_(e) {
  var body; try { body = JSON.parse(e.postData.contents); } catch (x) { return false; }
  var evs = body && Array.isArray(body.events) ? body.events : [];
  var mine = evs.filter(function (v) { return v && v.type === 'postback' && /^rcp\|/.test(String(v.postback && v.postback.data)); });
  mine.forEach(function (v) { try { rcpHandle_(v); } catch (err) { console.error('rcpHandle_ ' + err); } });
  return mine.length > 0 && mine.length === evs.length;
}
function rcpHandle_(ev) {
  var p = String(ev.postback.data).split('|'), act = p[1], id = p[2], brand = decodeURIComponent(p[3] || ''), uid = String(ev.source && ev.source.userId || '');
  // Apps Script อ่าน header ลายเซ็นของ LINE ไม่ได้ → ปุ่มทุกปุ่มมีลายเซ็นของเราเอง ผูกกับ คน + ออเดอร์ + ร้าน
  if (!uid || p[4] !== rcpSig_(uid, id, brand)) { console.warn('rcp: ลายเซ็นไม่ตรง ' + id); return; }
  var say = function (m) { bstReply_(ev.replyToken, '', [m]); };   // reply เท่านั้น ไม่ push
  var o = rcpOrder_(uid, id), r = o && rcpOf_(o, brand);
  if (!r) return say(rcpText_('ไม่พบออเดอร์นี้ค่ะ ทีม Mera กำลังเช็กให้นะคะ'));
  if (act === 'ok') {
    if (r.state === 'received') return say(rcpText_('บันทึกว่าได้รับของจาก ' + brand + ' ไว้แล้วค่ะ'));
    if (r.state !== 'shipped') return say(rcpText_('ออเดอร์นี้ยังกดรับไม่ได้ค่ะ ดูสถานะได้ที่ ' + rcpUrl_(id)));
    var res = rcpAs_(uid, function () { return webRoute_({ action: 'confirmReceived', id: id, brand: brand, note: '' }); });
    if (!res || !res.ok) return say(rcpText_('บันทึกไม่สำเร็จค่ะ ลองกดอีกครั้ง หรือกดรับที่ ' + rcpUrl_(id)));
    rcpMark_(id, brand, uid, { asks: RCP.MAX_ASKS, act: 'Received (LINE)' });
    return say(rcpThanks_(id, brand, uid));
  }
  if (act === 'wait') {
    if (r.state === 'received') return say(rcpText_('ออเดอร์นี้บันทึกว่าได้รับแล้วค่ะ ถ้ายังไม่ได้ของจริง ๆ แจ้งที่ ' + rcpUrl_(id)));
    rcpMark_(id, brand, uid, { next: Date.now() + RCP.AGAIN_DAYS * RCP_DAY, act: 'Not yet' });
    var s = rcpShip_(o, brand);
    return say(rcpText_('รับทราบค่ะ ไว้ถามใหม่อีก ' + RCP.AGAIN_DAYS + ' วันนะคะ' + (s && s.tracking ? '\n' + [s.company, s.tracking].filter(Boolean).join(' ') : '')));
  }
}

/* ---------- ใช้คำสั่งเดิมของเว็บในนามลูกค้าที่กด ---------- */
/** webAuth_ ปกติอ่านจาก idToken ของเว็บ · ที่นี่รู้ตัวตนจาก LINE แล้ว จึงให้คืนคนนี้เฉพาะช่วงที่เรียก fn */
function rcpAs_(uid, fn) {
  var orig = webAuth_;
  webAuth_ = function () { return { userId: uid, name: '' }; };   // eslint-disable-line no-func-assign
  try { return fn(); } finally { webAuth_ = orig; }   // eslint-disable-line no-func-assign
}
function rcpOrder_(uid, id) {
  var j = rcpAs_(uid, function () { return webRoute_({ action: 'order', id: id }); });
  return j && j.ok ? j.order : null;
}
function rcpOf_(o, brand) { return (o.receipt || []).filter(function (x) { return String(x.brand || '') === brand; })[0]; }
function rcpShip_(o, brand) {
  var s = (o.shipments || []).filter(function (x) { return x.brand === brand; })[0];
  return s || (o.tracking ? { company: o.shippingCompany, tracking: o.tracking } : null);
}
function rcpSig_(uid, id, brand) {
  var key = webProp_('LINE_CHANNEL_ACCESS_TOKEN', '');
  if (!key) throw new Error('ไม่มี LINE_CHANNEL_ACCESS_TOKEN');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('rcp|' + uid + '|' + id + '|' + brand, key, Utilities.Charset.UTF_8)).slice(0, 22);
}
function rcpData_(act, id, brand, uid) { return ['rcp', act, id, encodeURIComponent(brand), rcpSig_(uid, id, brand)].join('|'); }
function rcpUrl_(id) { return RCP.SITE + '?order=' + encodeURIComponent(id); }

/* ---------- การ์ด LINE ---------- */
function rcpText_(t) { return { type: 'text', text: t }; }
function rcpT_(text, o) { return Object.assign({ type: 'text', text: String(text), wrap: true }, o || {}); }
function rcpFooter_(id, brand, uid, asking) {
  var btn = function (style, action) { return { type: 'button', style: style, height: 'sm', color: style === 'primary' ? '#841132' : undefined, action: action }; };
  var c = [btn('primary', { type: 'postback', label: 'ได้รับของแล้ว', data: rcpData_('ok', id, brand, uid), displayText: 'ได้รับของจาก ' + brand + ' แล้ว' })];
  if (asking) c.push(btn('secondary', { type: 'postback', label: 'ยังไม่ได้รับ', data: rcpData_('wait', id, brand, uid), displayText: 'ยังไม่ได้รับของจาก ' + brand }));
  c.push(btn('link', { type: 'uri', label: asking ? 'มีปัญหากับสินค้า' : 'ติดตามออเดอร์', uri: rcpUrl_(id) }));
  return { type: 'box', layout: 'vertical', spacing: 'sm', paddingAll: '12px', contents: c.map(function (x) { return JSON.parse(JSON.stringify(x)); }) };
}
function rcpAskBubble_(o, brand, uid) {
  var items = (o.items || []).filter(function (x) { return String(x.brand || '') === brand; }), s = rcpShip_(o, brand);
  return { type: 'bubble', size: 'kilo', styles: { body: { backgroundColor: '#FFFBED' }, footer: { backgroundColor: '#FFFBED' } },
    body: { type: 'box', layout: 'vertical', spacing: 'sm', paddingAll: '16px', contents: [
      rcpT_('ได้รับของจาก ' + brand + ' หรือยังคะ?', { weight: 'bold', size: 'md', color: '#841132' }),
      rcpT_(items.map(function (x) { return x.name + (x.qty > 1 ? ' ×' + x.qty : ''); }).join(', ') || 'ออเดอร์ ' + o.id, { size: 'sm', color: '#5e2a37' }),
      rcpT_(['ออเดอร์ ' + o.id].concat(s && s.tracking ? [[s.company, s.tracking].filter(Boolean).join(' ')] : []).join('\n'), { size: 'xs', color: '#767676' }),
    ] }, footer: rcpFooter_(o.id, brand, uid, true) };
}
function rcpThanks_(id, brand, uid) {
  var till = Utilities.formatDate(new Date(Date.now() + 3 * RCP_DAY), RCP.TZ, 'd/M');
  var left = ''; try { var o = rcpOrder_(uid, id), n = (o && o.receipt || []).filter(function (x) { return x.state === 'preparing' || x.state === 'shipped'; }).length; if (n) left = '\nเหลืออีก ' + n + ' ร้านในออเดอร์นี้'; } catch (e) {}
  return rcpText_('บันทึกแล้ว ขอบคุณค่ะ ✦\nได้รับของจาก ' + brand + ' (' + id + ')' + left + '\n\nถ้ามีปัญหา แจ้งได้ถึงวันที่ ' + till + ' ที่ ' + rcpUrl_(id));
}

/* ---------- ถามอัตโนมัติ (ทุกชั่วโมง) ---------- */
function rcpSheet_() {
  var ss = webSS_(), sh = ss.getSheetByName(RCP.TAB);
  if (!sh) { sh = ss.insertSheet(RCP.TAB); sh.getRange(1, 1, 1, RCP_HEADS.length).setValues([RCP_HEADS]); }
  return sh;
}
function rcpRows_() {
  var sh = rcpSheet_(), n = sh.getLastRow() - 1, m = {};
  if (n > 0) sh.getRange(2, 1, n, RCP_HEADS.length).getValues().forEach(function (r, i) { m[String(r[0])] = { row: i + 2, first: rcpMs_(r[4]), asks: Number(r[5]) || 0, next: rcpMs_(r[6]) }; });
  return m;
}
function rcpMs_(v) { var t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v); return isFinite(t) ? t : 0; }
function rcpMark_(id, brand, uid, ch, rows) {
  var key = id + '|' + brand, sh = rcpSheet_(), old = (rows || rcpRows_())[key], now = Date.now();
  var v = { first: old ? old.first : ch.first || now, asks: ch.asks != null ? ch.asks : old ? old.asks : 0, next: ch.next != null ? ch.next : old ? old.next : 0 };
  sh.getRange(old ? old.row : sh.getLastRow() + 1, 1, 1, RCP_HEADS.length).setValues([[key, id, brand, uid, new Date(v.first), v.asks, v.next ? new Date(v.next) : '', ch.act || '', new Date(now)]]);
}
function rcpTick() {
  var hr = Number(Utilities.formatDate(new Date(), RCP.TZ, 'H'));
  if (!RCP.ASK || hr < RCP.HOURS[0] || hr >= RCP.HOURS[1]) return 0;
  var now = Date.now(), rows = rcpRows_(), by = {};
  webOrders_().rows.forEach(function (r) {
    var st = String(r['Status']), id = String(r['Order ID'] || ''), uid = String(r['LINE User ID'] || '').trim();
    if ((st !== 'Shipped' && st !== 'Partially Shipped') || !id || !uid) return;
    var made = rcpMs_(r['Created At']); if (made && now - made > (RCP.MAX_AGE_DAYS + 7) * RCP_DAY) return;
    var o = rcpOrder_(uid, id); if (!o) return;
    (o.receipt || []).forEach(function (x) {
      if (x.state !== 'shipped') return;
      var brand = String(x.brand || ''), k = rows[id + '|' + brand], s = rcpShip_(o, brand) || {};
      var at = rcpMs_(s.shippedAt || s.at) || rcpMs_(o.shippedAt);
      if (!k) { rcpMark_(id, brand, uid, { first: at || now, next: (at || now) + RCP.ASK_DAYS * RCP_DAY, act: 'Seen' }); k = rows[id + '|' + brand] = rcpRows_()[id + '|' + brand]; }
      if (k.asks >= RCP.MAX_ASKS || now < k.next || now - k.first > RCP.MAX_AGE_DAYS * RCP_DAY) return;
      (by[uid] = by[uid] || []).push({ id: id, brand: brand, asks: k.asks, bubble: rcpAskBubble_(o, brand, uid) });
    });
  });
  var token = webProp_('LINE_CHANNEL_ACCESS_TOKEN', ''), sent = 0;
  Object.keys(by).forEach(function (uid) {
    var l = by[uid].slice(0, 10);
    // บันทึกก่อนส่ง: ถ้าสคริปต์ล่มกลางทาง ลูกค้าไม่โดนถามซ้ำ
    l.forEach(function (x) { rcpMark_(x.id, x.brand, uid, { asks: x.asks + 1, next: now + RCP.AGAIN_DAYS * RCP_DAY, act: 'Asked' }); });
    var msg = { type: 'flex', altText: 'ได้รับของจาก ' + l.map(function (x) { return x.brand; }).join(', ') + ' หรือยังคะ?', contents: l.length === 1 ? l[0].bubble : { type: 'carousel', contents: l.map(function (x) { return x.bubble; }) } };
    if (rcpPush_(uid, token, msg)) sent++;
  });
  return sent;
}
function rcpPush_(to, token, msg) {
  var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ to: to, messages: [msg] }) });
  if (res.getResponseCode() !== 200) { console.error('rcpPush_ ' + res.getResponseCode() + ' ' + res.getContentText()); return false; }
  return true;
}
function rcpSetup() {
  rcpSheet_();
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'rcpTick'; })) ScriptApp.newTrigger('rcpTick').timeBased().everyHours(1).create();
  console.log('พร้อมแล้ว: แท็บ ' + RCP.TAB + ' + rcpTick ทุกชั่วโมง');
}
/** ทดสอบ: ใส่เลขออเดอร์ของทีมที่สถานะ "จัดส่งแล้ว" · ส่งการ์ดเข้า LINE ของเจ้าของออเดอร์นั้นคนเดียว */
function rcpTest() {
  var ID = 'MO-0000';
  var r = webOrders_().rows.filter(function (x) { return String(x['Order ID']) === ID; })[0];
  if (!r) return console.log('ไม่พบ ' + ID + ' (แก้ค่า ID ใน rcpTest ก่อน)');
  var uid = String(r['LINE User ID']).trim(), o = rcpOrder_(uid, ID);
  if (!o) return console.log('อ่านออเดอร์ผ่าน webRoute_ ไม่ได้ · เช็กว่าคำสั่ง order ใช้ webAuth_');
  console.log(JSON.stringify({ status: o.status, receipt: o.receipt, shipments: o.shipments }));
  (o.receipt || []).filter(function (x) { return x.state === 'shipped'; }).forEach(function (x) {
    rcpPush_(uid, webProp_('LINE_CHANNEL_ACCESS_TOKEN', ''), { type: 'flex', altText: 'ทดสอบกดรับของ', contents: rcpAskBubble_(o, String(x.brand || ''), uid) });
  });
}
