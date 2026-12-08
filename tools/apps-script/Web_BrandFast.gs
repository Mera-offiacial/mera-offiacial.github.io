/**
 * Web_BrandFast.gs — หน้าแบรนด์ (Mera Seller) เปิดเร็ว ไม่เกิน ~3 วิ (8 ธ.ค. 2026)
 * ---------------------------------------------------------------------------
 * ปัญหาเดิม: brandOrders ใช้ 7–10 วิ เพราะทุกครั้งที่แบรนด์เปิดหน้า ระบบคำนวณยอดโอน (webPayoutSync_) ของทุกออเดอร์
 *   ทุกแบรนด์ใหม่ใน lock (คำขออื่น เช่น ลูกค้าสั่งซื้อ ต้องรอคิว) · brandProducts 7–9 วิ · brandCampaign 5–6 วิ
 *
 * ไฟล์นี้:
 *   1) เก็บคำตอบ brandOrders / brandProducts / brandCampaign ของแต่ละแบรนด์ไว้ใน CacheService
 *      → แบรนด์เปิดหน้า = ส่งคำตอบที่เตรียมไว้ทันที (เหลือแค่เวลาเปิด Apps Script ~2 วิ)
 *   2) งานเบื้องหลังทุก 10 นาที (bfTick): ถ้ามีอะไรเปลี่ยน → คำนวณยอดโอน 1 ครั้ง แล้วเตรียมคำตอบใหม่ของทุกแบรนด์
 *      ที่เปิดหน้าแบรนด์ภายใน 14 วัน · ไม่มีอะไรเปลี่ยนเลย = ทำใหม่ทุก 15 นาที (แคมเปญชั่วโมงละครั้ง)
 *   3) ข้อมูลเก่าใช้ไม่ได้ทันทีเมื่อ: ทีมแก้ชีต (onEdit) · ลูกค้าสั่งซื้อ / ยืนยันรับของ ฯลฯ ผ่านเว็บ · แบรนด์กรอกเลขพัสดุ / แก้สต็อก / ส่งแคมเปญ
 *      (เปลี่ยนจาก LINE webhook / trigger อื่น ที่ไม่ผ่านเว็บ → อัปเดตภายใน 15 นาที · หรือทันทีเมื่อแบรนด์กดโหลดใหม่ /
 *       เปิดจากปุ่มในการ์ด LINE เพราะหน้าเว็บส่ง fresh: 1 มา)
 *   ไม่ได้แก้ไฟล์เดิม · ปิดได้ทันทีด้วย Script Property BF_OFF = 1 หรือลบบรรทัดใน webRoute_
 *
 * ติดตั้ง:
 *   1. วางไฟล์นี้ในโปรเจกต์ "Inventory + GB" (ไฟล์ใหม่ ชื่อ Web_BrandFast)
 *   2. Web_Order.gs → webRoute_ → ใส่บรรทัดนี้เป็นบรรทัดแรก (เหนือบรรทัด Web_Fast):
 *        const bf = webBrandFastRoute_(b); if (bf) return bf;   // Web_BrandFast.gs
 *   3. Run bfSetup (ตั้ง trigger ทุก 10 นาที + onEdit · เตรียมคำตอบรอบแรก)
 *   4. Deploy → Manage deployments → ✏️ → Version: New version (ลิงก์ /exec เดิม) — ห้าม New deployment
 * Run ได้: bfSetup · bfWarmNow (เตรียมใหม่ทันที) · bfStatus · bfOff / bfOn
 */

var BF = {
  READ: { brandOrders: 1, brandProducts: 1, brandCampaign: 1 },
  // อ่านอย่างเดียว ไม่ทำให้ข้อมูลหน้าแบรนด์เปลี่ยน → ไม่ล้าง cache
  NO_BUMP: { config: 1, quote: 1, profile: 1, memberGet: 1, quoteCart: 1, myOrders: 1, order: 1, myCoupons: 1,
    publicCoupons: 1, claimCoupon: 1, cartInit: 1, content: 1, catalog: 1, appPairPoll: 1, appPairLink: 1, adminDash: 1, traffic: 1 },
  BRAND_WRITE: { brandShip: 1, brandStock: 1, brandEdit: 1, brandCampaignSave: 1 },   // ล้างเฉพาะแบรนด์นั้น (+ทั้งหมดสำหรับ brandShip)
  TTL: 21600,                      // CacheService สูงสุด 6 ชม.
  MAX_BYTES: 95000,                // CacheService รับได้ ~100KB ต่อค่า
  FORCE_MS: 15 * 60 * 1000,        // ไม่มีสัญญาณเปลี่ยน (เช่น ออเดอร์ Group Buy จาก LINE) → เตรียมใหม่ทุก 15 นาที
  CAMP_MS: 60 * 60 * 1000,         // แคมเปญเปลี่ยนไม่บ่อย → ชั่วโมงละครั้ง
  SEEN_DAYS: 14,                   // เตรียมเฉพาะแบรนด์ที่เปิดหน้าแบรนด์ภายในกี่วัน
  SYNC_FRESH_MS: 15 * 60 * 1000    // คำนวณยอดโอนล่าสุดไม่เกิน 15 นาที → คำขอสด (cache ไม่มี) ไม่ต้องคำนวณซ้ำ
};

/* ---------- ทางเข้า (บรรทัดแรกของ webRoute_) ---------- */
function webBrandFastRoute_(b) {
  if (!b || !b.action || b._bf) return null;
  try { if (PropertiesService.getScriptProperties().getProperty('BF_OFF') === '1') return null; } catch (e) { return null; }
  var a = String(b.action);
  if (BF.READ[a]) return bfRead_(b);
  if (BF.NO_BUMP[a]) return null;
  // คำสั่งที่เปลี่ยนข้อมูล: ทำตามปกติ แล้วล้าง cache (แม้ error ก็ล้าง เผื่อเขียนไปบางส่วน)
  try { return webRoute_(bfMark_(b)); }
  finally {
    try {
      if (BF.BRAND_WRITE[a] && a !== 'brandShip') bfBumpKey_(b.key); else bfBump_();
    } catch (e) { console.warn('bf bump', e); }
  }
}
function bfMark_(b) { var o = {}; Object.keys(b).forEach(function (k) { o[k] = b[k]; }); o._bf = 1; return o; }

function bfRead_(b) {
  var key = String(b.key || '').trim();
  if (key.length < 16) return null;                       // ให้ระบบเดิมตอบ error ตามเดิม
  var c = CacheService.getScriptCache(), ck = bfCk_(b.action, key), ver = bfVer_(key);
  var hit = b.fresh ? null : c.get(ck);   // fresh = แบรนด์กดโหลดใหม่ / เปิดจากลิงก์ในการ์ด LINE → ดึงสดเสมอ
  if (hit) {
    var i = hit.indexOf('|');
    if (i > 0 && hit.slice(0, i) === ver) { bfSeen_(key); try { return JSON.parse(hit.slice(i + 1)); } catch (e) {} }
  }
  // ไม่มีในที่เตรียมไว้ → คำนวณสด (ถ้าเพิ่งคำนวณยอดโอนไม่เกิน 10 นาที ข้ามการคำนวณซ้ำ)
  var out = bfCompute_(b.action, key, bfSyncFresh_());
  bfSeen_(key);
  return out;
}

/* คำนวณคำตอบ (เรียกระบบเดิม) แล้วเก็บ · skipSync = ไม่คำนวณยอดโอนซ้ำ (เพิ่งทำแล้ว) */
function bfCompute_(action, key, skipSync) {
  var ver = bfVer_(key), real = null, out;
  if (skipSync && typeof webPayoutSync_ === 'function' && typeof webPayLines_ === 'function') {
    real = webPayoutSync_;
    webPayoutSync_ = function () { return webPayLines_(); };   // เฉพาะในคำขอนี้ (อ่านแท็บ Brand Payouts อย่างเดียว)
  }
  try { out = webRoute_({ action: action, key: key, _bf: 1 }); }
  finally { if (real) webPayoutSync_ = real; }
  if (out && out.ok) {
    try {
      var s = JSON.stringify(out);
      if (s.length < BF.MAX_BYTES) CacheService.getScriptCache().put(bfCk_(action, key), ver + '|' + s, BF.TTL);
    } catch (e) { console.warn('bf put', e); }
  }
  return out;
}

/* ---------- เวอร์ชัน (ล้าง cache = เปลี่ยนเลข) ---------- */
function bfVer_(key) {
  var c = CacheService.getScriptCache(), g = c.get('bf_ver') || '0', k = key ? (c.get('bf_vk_' + bfHash_(key)) || '0') : '0';
  return g + '.' + k;
}
function bfBump_() {
  var v = String(Date.now());
  CacheService.getScriptCache().put('bf_ver', v, BF.TTL);
  PropertiesService.getScriptProperties().setProperty('bf_dirty', v);
}
function bfBumpKey_(key) {
  key = String(key || '').trim(); if (!key) return bfBump_();
  CacheService.getScriptCache().put('bf_vk_' + bfHash_(key), String(Date.now()), BF.TTL);
  PropertiesService.getScriptProperties().setProperty('bf_dirty', String(Date.now()));
}
function bfCk_(action, key) { return 'bf_' + action + '_' + bfHash_(key); }
function bfHash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)).slice(0, 12)
    .map(function (x) { return ((x + 256) % 256).toString(16); }).map(function (h) { return h.length < 2 ? '0' + h : h; }).join('');
}
function bfSyncFresh_() {
  var t = Number(CacheService.getScriptCache().get('bf_sync_at') || 0);
  return Date.now() - t < BF.SYNC_FRESH_MS;
}

/* แบรนด์ที่เปิดหน้าแบรนด์ (จดวันละครั้งต่อแบรนด์) */
function bfSeen_(key) {
  try {
    var c = CacheService.getScriptCache(), h = bfHash_(key), flag = 'bf_seen_' + h;
    if (c.get(flag)) return;
    c.put(flag, '1', 21600);
    var p = PropertiesService.getScriptProperties(), m = {};
    try { m = JSON.parse(p.getProperty('bf_seen') || '{}'); } catch (e) { m = {}; }
    m[h] = Date.now();
    p.setProperty('bf_seen', JSON.stringify(m));
  } catch (e) { console.warn('bf seen', e); }
}

/* ---------- งานเบื้องหลัง ---------- */
function bfTick() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('BF_OFF') === '1') return;
  var dirty = Number(p.getProperty('bf_dirty') || 0), last = Number(p.getProperty('bf_warm_at') || 0);
  if (dirty <= last && Date.now() - last < BF.FORCE_MS) return;     // ไม่มีอะไรเปลี่ยน
  bfWarm_();
}
function bfWarmNow() { bfWarm_(true); }

function bfWarm_(all) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { console.log('bfWarm: มีงานอื่นถือ lock อยู่ ข้ามรอบนี้'); return; }
  var p = PropertiesService.getScriptProperties(), started = Date.now(), done = 0, failed = 0;
  p.setProperty('bf_warm_at', String(started));
  try {
    try { webPayoutSync_(); CacheService.getScriptCache().put('bf_sync_at', String(Date.now()), BF.TTL); }
    catch (e) { console.warn('bfWarm sync', e); }
  } finally { lock.releaseLock(); }
  var seen = {}; try { seen = JSON.parse(p.getProperty('bf_seen') || '{}'); } catch (e) {}
  var since = Date.now() - BF.SEEN_DAYS * 864e5;
  // แคมเปญเปลี่ยนไม่บ่อย → เตรียมใหม่ทุก 60 นาที (ประหยัดโควตา) · ออเดอร์ / สินค้า เตรียมทุกครั้งที่มีอะไรเปลี่ยน
  var campDue = all || Date.now() - Number(p.getProperty('bf_camp_at') || 0) > BF.CAMP_MS;
  var actions = Object.keys(BF.READ).filter(function (a) { return a !== 'brandCampaign' || campDue; });
  if (campDue) p.setProperty('bf_camp_at', String(Date.now()));
  webBrandList_().filter(function (x) { return x.active && x.key && x.key.length >= 16; }).forEach(function (x) {
    if (!all && !(seen[bfHash_(x.key)] > since)) return;
    actions.forEach(function (a) {
      if (Date.now() - started > 4.5 * 60 * 1000) return;           // กันเกิน 6 นาที
      try { bfCompute_(a, x.key, true); done++; } catch (e) { failed++; }
    });
  });
  console.log('bfWarm: เตรียม ' + done + ' คำตอบ · ไม่สำเร็จ ' + failed + ' · ' + Math.round((Date.now() - started) / 1000) + ' วิ');
}

/* ทีมแก้ชีต → ข้อมูลเก่าใช้ไม่ได้ (installable onEdit) */
function bfOnEdit(e) {
  try {
    var n = e && e.range ? e.range.getSheet().getName() : '';
    if (/^(Traffic|Stock Log|OA Daily)/.test(n)) return;
    bfBump_();
  } catch (err) { console.warn('bfOnEdit', err); }
}

/* ---------- ติดตั้ง / สถานะ ---------- */
function bfSetup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['bfTick', 'bfOnEdit'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('bfTick').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('bfOnEdit').forSpreadsheet(webSS_()).onEdit().create();
  PropertiesService.getScriptProperties().deleteProperty('BF_OFF');
  bfBump_();
  bfWarm_(true);
  console.log('ตั้ง trigger bfTick (10 นาที) + bfOnEdit แล้ว · อย่าลืม Deploy → New version');
}
function bfOff() { PropertiesService.getScriptProperties().setProperty('BF_OFF', '1'); console.log('ปิดแล้ว: หน้าแบรนด์ใช้ระบบเดิม'); }
function bfOn() { PropertiesService.getScriptProperties().deleteProperty('BF_OFF'); bfBump_(); console.log('เปิดแล้ว'); }
function bfStatus() {
  var p = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  var seen = {}; try { seen = JSON.parse(p.getProperty('bf_seen') || '{}'); } catch (e) {}
  var t = function (v) { return v ? new Date(Number(v)) : '-'; };
  console.log('BF_OFF: ' + (p.getProperty('BF_OFF') === '1' ? 'ปิด' : 'เปิด') +
    ' · trigger: ' + ScriptApp.getProjectTriggers().filter(function (x) { return /^bf/.test(x.getHandlerFunction()); }).map(function (x) { return x.getHandlerFunction(); }).join(', ') +
    ' · เตรียมล่าสุด: ' + t(p.getProperty('bf_warm_at')) + ' · มีการเปลี่ยนล่าสุด: ' + t(p.getProperty('bf_dirty')) +
    ' · คำนวณยอดโอนล่าสุด: ' + t(c.get('bf_sync_at')) + ' · แบรนด์ที่เปิดหน้า: ' + Object.keys(seen).length);
}
