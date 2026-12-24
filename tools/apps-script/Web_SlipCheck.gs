/**
 * Web_SlipCheck.gs: ตรวจสลิปพร้อมเพย์อัตโนมัติด้วย AI (ร่าง 24 ธ.ค. 2026)
 *
 * ไม่แก้ไฟล์เดิม: อ่านแท็บ Web Orders → ออเดอร์ที่ Status = Pending Slip และ Slip Status = Pending
 * → ดึงรูปสลิปจาก Drive → ให้ Gemini อ่าน → เช็ก 4 ข้อ → บันทึกในแท็บ Slip Checks + แจ้งไลน์กลุ่มทีม
 *
 * โหมด (Script Property SLIP_AUTO):
 *   off    = ไม่ทำอะไร
 *   shadow = (ค่าเริ่ม) AI ตรวจและบอกผลในไลน์ทีมเท่านั้น ทีมยังกด Slip Status เองเหมือนเดิม
 *   on     = ผ่านครบ 4 ข้อ → ตั้ง Slip Status = Paid + webConfirm_() ให้เอง
 * ไม่ว่าโหมดไหน ระบบไม่เคยปฏิเสธสลิปเอง: ไม่ผ่าน = ส่งให้ทีมดู
 *
 * คำสั่ง: scSetup (สร้างแท็บ + ตั้งเวลาทุก 5 นาที, โหมด shadow) · scStop · scModeOn · scModeShadow · scTestOne
 */
var SC = {
  TAB: 'Slip Checks',
  HEADS: ['Checked At', 'Order ID', 'Slip URL', 'Mode', 'Result', 'Reasons', 'Amount', 'Order Total', 'Paid At (slip)',
    'Receiver', 'Receiver Account', 'Bank', 'Ref', 'Action', 'Tokens', 'AI JSON'],
  BATCH: 8,               // ต่อรอบ (ทุก 5 นาที)
  WINDOW_H: 24,           // โอนก่อนแนบสลิปได้ไม่เกินกี่ชั่วโมง
  LATE_MIN: 10,           // เผื่อนาฬิกาเพี้ยน: เวลาในสลิปหลังเวลาแนบได้ไม่เกินกี่นาที
  TZ: 'Asia/Bangkok'
};

var SC_PROMPT = [
  'You read Thai bank transfer slips (e-slips from Thai banking apps, PromptPay, TrueMoney).',
  'Return JSON only. If the image is not a completed transfer slip, set isSlip=false.',
  'amount: the transferred amount in THB as a number (no fee). datetime: transfer date and time as ISO 8601 with +07:00.',
  'Thai Buddhist years (2569) must be converted to Gregorian (2026). Thai month abbreviations: ม.ค.=01 ... ธ.ค.=12.',
  'receiverName / receiverAccount / senderName: exactly as printed (masked digits keep x). bank: sending bank or app.',
  'ref: the transaction reference number exactly as printed. confidence: 0-1 how sure you are the slip is genuine and fully readable.',
  'Never guess a value that is not printed: use empty string or 0.'
].join('\n');

function scSchema_() {
  return { type: 'OBJECT', properties: {
    isSlip: { type: 'BOOLEAN' }, amount: { type: 'NUMBER' }, datetime: { type: 'STRING' },
    receiverName: { type: 'STRING' }, receiverAccount: { type: 'STRING' }, senderName: { type: 'STRING' },
    bank: { type: 'STRING' }, ref: { type: 'STRING' }, confidence: { type: 'NUMBER' }
  }, required: ['isSlip', 'amount', 'datetime', 'receiverName', 'receiverAccount', 'ref', 'confidence'] };
}

/* ---------- คำสั่งที่กดรันเอง ---------- */
function scSetup() {
  scSheet_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'scTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('scTick').timeBased().everyMinutes(5).create();
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SLIP_AUTO')) p.setProperty('SLIP_AUTO', 'shadow');
  console.log('พร้อมแล้ว · โหมด ' + p.getProperty('SLIP_AUTO') + ' · ตรวจทุก 5 นาที');
}
function scStop() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'scTick') ScriptApp.deleteTrigger(t); });
  console.log('หยุดตรวจสลิปอัตโนมัติแล้ว');
}
function scModeOn() { PropertiesService.getScriptProperties().setProperty('SLIP_AUTO', 'on'); console.log('โหมด on: ผ่านครบ → ยืนยันให้เอง'); }
function scModeShadow() { PropertiesService.getScriptProperties().setProperty('SLIP_AUTO', 'shadow'); console.log('โหมด shadow: บอกผลอย่างเดียว'); }

/** ทดสอบกับออเดอร์เดียว ไม่บันทึก ไม่แจ้ง ไม่ยืนยัน: ใส่เลขออเดอร์แล้วกด Run */
function scTestOne() {
  var id = 'MO-0007';
  var r = webOrders_().find(id);
  if (!r) return console.log('ไม่พบ ' + id);
  var out = scCheck_(r, scUsedRefs_());
  console.log(JSON.stringify({ result: out.result, reasons: out.reasons, ai: out.ai }, null, 1));
}

/* ---------- ตัวตั้งเวลา ---------- */
function scTick() {
  var mode = scMode_();
  if (mode === 'off') return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var t = webOrders_(), sh = scSheet_();
    var done = scDone_(sh), used = scUsedRefs_(sh), n = 0;
    t.rows.forEach(function (r) {
      if (n >= SC.BATCH) return;
      if (r['Status'] !== 'Pending Slip' || String(r['Slip Status']) !== 'Pending') return;
      var url = String(r['Slip URL'] || '');
      if (!url || !(Number(r['Total']) > 0)) return;
      var k = r['Order ID'] + '|' + url;
      if (done[k] === 'ok' || done[k] >= 3) return;      // ตรวจแล้ว หรือพังครบ 3 รอบ (แนบใหม่ = URL ใหม่ = ตรวจใหม่)
      n++;
      var out;
      try { out = scCheck_(r, used); } catch (e) { out = { result: 'error', reasons: [String(e.message || e).slice(0, 200)], ai: {} }; }
      var action = out.result === 'error' && (done[k] || 0) < 2 ? 'retry' : scAct_(t, r, out, mode);
      sh.appendRow(scRow_(r, url, mode, out, action));
      if (out.ai && out.ai.ref) used[scRefKey_(out.ai.ref)] = r['Order ID'];
    });
  } finally { lock.releaseLock(); }
}

/* ---------- ตรวจหนึ่งออเดอร์ ---------- */
function scCheck_(r, used) {
  var blob = scSlipBlob_(r['Slip URL']);
  var model = (typeof rcModel_ === 'function') ? rcModel_() : 'gemini-3.1-flash-lite';
  var res = scAsk_(blob.getContentType(), Utilities.base64Encode(blob.getBytes()), model);
  var ai = res.data || {}, why = [];

  if (!ai.isSlip) why.push('รูปนี้ไม่ใช่สลิปโอนเงิน หรืออ่านไม่ออก');
  else {
    var total = Math.round(Number(r['Total']) * 100), amt = Math.round(Number(ai.amount || 0) * 100);
    if (amt !== total) why.push('ยอดในสลิป ' + scBaht_(amt / 100) + ' / ออเดอร์ ' + scBaht_(total / 100));

    if (!scReceiverOk_(ai)) why.push('ผู้รับในสลิปไม่ใช่บัญชี Mera (' + (ai.receiverName || '-') + ' ' + (ai.receiverAccount || '') + ')');

    var paid = ai.datetime ? new Date(ai.datetime) : null;
    var up = scDate_(r['Slip Uploaded At']) || scDate_(r['Created At']) || new Date();
    if (!paid || isNaN(paid)) why.push('อ่านวันเวลาโอนไม่ได้');
    else if (paid.getTime() > up.getTime() + SC.LATE_MIN * 60000) why.push('เวลาในสลิปหลังเวลาที่แนบ');
    else if (up.getTime() - paid.getTime() > SC.WINDOW_H * 3600000) why.push('โอนเกิน ' + SC.WINDOW_H + ' ชม. ก่อนสั่ง (' + scFmt_(paid) + ')');

    var key = scRefKey_(ai.ref);
    if (!key) why.push('อ่านเลขอ้างอิงไม่ได้');
    else if (used[key] && used[key] !== r['Order ID']) why.push('เลขอ้างอิงนี้เคยใช้กับ ' + used[key] + ' แล้ว (สลิปซ้ำ)');

    if (Number(ai.confidence) < 0.8) why.push('AI ไม่มั่นใจว่ารูปชัด/ครบ (' + Math.round(Number(ai.confidence) * 100) + '%)');
  }
  return { result: why.length ? 'review' : 'pass', reasons: why, ai: ai, tokens: res.tokens };
}

/**
 * ผู้รับตรงถ้าชื่อตรง และเลขบัญชีที่เห็นในสลิปตรง (24 ธ.ค. 2026: เลิกเทียบชื่อแค่ 4 ตัวแรก)
 *   ชื่อ: PAYMENT_ACCOUNT_NAME (ไทย) หรือ PAYMENT_ACCOUNT_NAME_EN (อังกฤษ) · ชื่อต้นตรงทั้งคำ นามสกุลย่อได้ เพราะบางธนาคารตัดท้าย
 *   เลขบัญชี: PROMPTPAY_ID หรือ PAYMENT_ACCOUNT_NO (หลายเลขคั่นด้วย , · ใส่ x แทนหลักที่ไม่รู้ได้)
 *   สลิปไม่โชว์เลข หรือยังไม่ได้ตั้งเลขไว้ = ชื่อกับนามสกุลต้องตรงเต็ม
 */
function scReceiverOk_(ai) {
  var name = [webProp_('PAYMENT_ACCOUNT_NAME', ''), webProp_('PAYMENT_ACCOUNT_NAME_EN', '')]
    .reduce(function (best, n) { return Math.max(best, scNameMatch_(ai.receiverName, n)); }, 0);
  if (!name) return false;
  var seen = scAccMask_(ai.receiverAccount);
  var known = (webProp_('PROMPTPAY_ID', '') + ',' + webProp_('PAYMENT_ACCOUNT_NO', '')).split(',').map(scAccMask_).filter(function (k) { return /\d/.test(k); });
  if (!/\d/.test(seen) || !known.length) return name === 2;
  return known.some(function (k) { return scAccMatch_(seen, k); });
}
/** 2 = ชื่อ+นามสกุลตรงเต็ม · 1 = ชื่อต้นตรง นามสกุลถูกย่อ · 0 = ไม่ตรง */
function scNameMatch_(got, want) {
  var g = scNameParts_(got), w = scNameParts_(want);
  if (!g.length || !w.length || g[0] !== w[0]) return 0;
  var gs = g.slice(1).join(''), ws = w.slice(1).join('');
  if (gs === ws) return 2;
  return gs && ws.indexOf(gs) === 0 ? 1 : 0;
}
function scNameParts_(v) {
  return String(v || '').normalize('NFC').toLowerCase().replace(/[*•]/g, '').trim()
    .replace(/^(นางสาว|น\.\s*ส\.|นาย|นาง|(miss|mrs|ms|mr)(\.|\s))\s*/, '').split(/[\s.]+/).filter(String);
}
/** เหลือแค่ตัวเลขกับ x (หลักที่ถูกปิด) */
function scAccMask_(v) { return String(v || '').replace(/[*•X]/g, 'x').replace(/[^0-9x]/g, ''); }
/** เทียบตามตำแหน่งจากขวา: xxx-x-x1234-x ปิดหลักสุดท้าย จึงเทียบแค่ท้ายเลขไม่ได้ · ต้องเห็นตรงกันอย่างน้อย 3 หลัก */
function scAccMatch_(a, b) {
  var hit = 0;
  for (var i = 1; i <= Math.min(a.length, b.length); i++) {
    var x = a[a.length - i], y = b[b.length - i];
    if (x === 'x' || y === 'x') continue;
    if (x !== y) return false;
    hit++;
  }
  return hit >= 3;
}

/* ---------- ทำตามผล ---------- */
function scAct_(t, r, out, mode) {
  var id = r['Order ID'];
  if (out.result === 'pass' && mode === 'on') {
    var fresh = t.find(id);
    if (!fresh || fresh['Status'] !== 'Pending Slip' || String(fresh['Slip Status']) !== 'Pending') return 'skip: ทีมจัดการไปแล้ว';
    t.set(fresh._row, { 'Slip Status': 'Paid' });
    webConfirm_(id);   // เหมือนทีมเปลี่ยน Slip Status เป็น Paid เอง: แจ้งลูกค้า + ส่งการ์ดหาแบรนด์
    webAdminText_('🤖✅ ' + id + ' สลิปผ่าน · ' + scBaht_(out.ai.amount) + ' · โอน ' + scFmt_(new Date(out.ai.datetime)) + '\nยืนยันให้อัตโนมัติแล้ว');
    return 'confirmed';
  }
  if (out.result === 'pass') {
    webAdminText_('🤖✅ ' + id + ' AI ว่าสลิปผ่าน (โหมดทดลอง: ยังไม่กดให้)\nยอด ' + scBaht_(out.ai.amount) + ' ตรง · ผู้รับตรง · เลขอ้างอิงไม่ซ้ำ\nทีมเปลี่ยน Slip Status เป็น Paid เองเหมือนเดิม');
    return 'notified';
  }
  webAdminText_('🤖⚠️ ' + id + ' สลิปต้องดู\n• ' + out.reasons.join('\n• ') + '\nสลิป: ' + r['Slip URL'] + '\nเช็กแอปธนาคารแล้วเปลี่ยน Slip Status ในแท็บ Web Orders เหมือนเดิม');
  return 'sent to team';
}

/* ---------- Gemini ---------- */
function scAsk_(mime, data, model) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) throw new Error('ยังไม่ได้ตั้ง GEMINI_API_KEY');
  var req = { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true, payload: JSON.stringify({
    systemInstruction: { parts: [{ text: SC_PROMPT }] },
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: data } }, { text: 'Read this slip.' }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: scSchema_() } }) };
  var code = 0;
  for (var i = 0; i < 2; i++) {
    if (i) Utilities.sleep(1500);
    var res; try { res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', req); } catch (e) { code = -1; continue; }
    code = res.getResponseCode();
    if (code === 200) {
      var j = JSON.parse(res.getContentText());
      var txt = j.candidates[0].content.parts.map(function (p) { return p.thought ? '' : p.text || ''; }).join('');
      return { data: JSON.parse(txt), tokens: (j.usageMetadata || {}).totalTokenCount || 0 };
    }
    if (code !== 429 && code < 500) break;
  }
  throw new Error('AI อ่านสลิปไม่ได้ (' + code + ')');
}

/* ---------- ช่วย ---------- */
function scDate_(v) { if (!v) return null; var d = new Date(v); return isNaN(d.getTime()) ? null : d; }
function scMode_() { return String(PropertiesService.getScriptProperties().getProperty('SLIP_AUTO') || 'shadow'); }
function scSlipBlob_(url) {
  var m = String(url).match(/[-\w]{25,}/);
  if (!m) throw new Error('ลิงก์สลิปไม่ถูกต้อง');
  return DriveApp.getFileById(m[0]).getBlob();
}
function scRefKey_(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function scBaht_(n) { return '฿' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function scFmt_(d) { return d && !isNaN(d) ? Utilities.formatDate(d, SC.TZ, 'd MMM HH:mm') : '-'; }

function scSheet_() {
  var ss = webSS_(), sh = ss.getSheetByName(SC.TAB);
  if (!sh) { sh = ss.insertSheet(SC.TAB); sh.appendRow(SC.HEADS); sh.setFrozenRows(1); }
  return sh;
}
function scRows_(sh) {
  var v = sh.getDataRange().getValues(), h = v.shift() || [];
  return v.map(function (row) { var o = {}; h.forEach(function (k, i) { o[k] = row[i]; }); return o; });
}
function scDone_(sh) {
  var d = {};
  scRows_(sh).forEach(function (x) {
    var k = x['Order ID'] + '|' + x['Slip URL'];
    if (x['Result'] !== 'error') d[k] = 'ok'; else if (d[k] !== 'ok') d[k] = (d[k] || 0) + 1;
  });
  return d;
}
function scUsedRefs_(sh) {
  var u = {};
  sh = sh || webSS_().getSheetByName(SC.TAB);   // ไม่สร้างแท็บเอง ให้ scTestOne อ่านอย่างเดียวจริง
  if (!sh) return u;
  scRows_(sh).forEach(function (x) { var k = scRefKey_(x['Ref']); if (k && !u[k]) u[k] = x['Order ID']; });
  return u;
}
function scRow_(r, url, mode, out, action) {
  var ai = out.ai || {};
  return [new Date(), r['Order ID'], url, mode, out.result, (out.reasons || []).join(' · '), ai.amount || '', r['Total'],
    ai.datetime || '', ai.receiverName || '', ai.receiverAccount || '', ai.bank || '', ai.ref ? "'" + ai.ref : '',
    action, out.tokens || 0, JSON.stringify(ai).slice(0, 2000)];
}
