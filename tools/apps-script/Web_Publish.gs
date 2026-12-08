/**
 * Mera · สินค้าใหม่ขึ้นเว็บเอง + รูปเปิดแชร์เอง (8 ธ.ค. 2026)
 * ---------------------------------------------------------------------------
 * ปัญหา 1: รูปที่แบรนด์อัปโหลดผ่าน Google Form อยู่ใน Drive แบบส่วนตัว → หน้าร้าน / หน้า Seller โหลดรูปไม่ได้
 * ปัญหา 2: เว็บดึงข้อมูลสินค้าใหม่ตามรอบของ GitHub (ตั้งไว้ 10 นาที แต่บางทีไม่รันเป็นชั่วโมง)
 *
 * ไฟล์นี้ (ใส่ในโปรเจกต์ Apps Script "Inventory + GB" เป็นไฟล์ใหม่ ไม่แก้ไฟล์เดิม):
 *   - ทุก 5 นาที: หาลิงก์รูป Drive ในแท็บคำตอบฟอร์ม (คอลัมน์ที่หัวมีคำว่า "รูป") → ตั้งแชร์ "ทุกคนที่มีลิงก์ · ดูได้"
 *   - ถ้ามีสินค้าใหม่ใน Product Database หรือเพิ่งเปิดแชร์รูป → สั่ง GitHub อัปเดตเว็บทันที (ขึ้นเว็บภายใน ~1–2 นาที)
 *
 * ติดตั้ง (ครั้งเดียว):
 *   1. โปรเจกต์ "Inventory + GB" → ➕ ไฟล์ Script ใหม่ ชื่อ Web_Publish → วางไฟล์นี้ → Save
 *   2. ใส่โทเค็น GitHub (github.com → Settings → Developer settings → Fine-grained tokens → Generate
 *       Repository access: Only select → Mera-offiacial/mera-offiacial.github.io · Permissions: Actions = Read and write)
 *      หน้า Script Properties เพิ่มไม่ได้ (เต็ม 50 ช่อง) → วางโทเค็นใน PUB_TOKEN_PASTE ด้านล่าง → Save
 *      → Run pubSaveToken → ลบโทเค็นออกให้เหลือ '' → Save (โทเค็นเก็บใน Script Properties แล้ว ไม่ค้างในโค้ด)
 *      ห้ามส่งโทเค็นในแชต / เอกสาร
 *   3. เลือกฟังก์ชัน pubSetup → Run → อนุญาตสิทธิ์ (Drive + ต่อเน็ต) → ดู log
 *      pubSetup จะเปิดแชร์รูปเก่าทั้งหมดให้ 1 รอบ + ตั้ง trigger ทุก 5 นาที + สั่งอัปเดตเว็บ 1 ครั้ง
 *   ไม่ต้อง Deploy (ทำงานด้วย trigger)
 *
 * ข้อจำกัด: บัญชีที่รันสคริปต์ต้องเป็นเจ้าของ (หรือมีสิทธิ์แก้ไข) ไฟล์รูป = บัญชีเจ้าของ Google Form
 *   ถ้าไม่ใช่ ไฟล์นั้นจะขึ้นใน log ว่า "แชร์ไม่ได้" → เจ้าของฟอร์มตั้งแชร์โฟลเดอร์ (File responses) เอง
 *   บัญชีองค์กร/มหาวิทยาลัยบางแห่งห้ามแชร์ "ทุกคนที่มีลิงก์" → ใช้บัญชีส่วนตัวเป็นเจ้าของฟอร์ม
 *
 * ฟังก์ชันที่ Run เองได้: pubSetup · pubShareAll (เปิดแชร์รูปทุกแถวอีกรอบ) · pubDeployNow (สั่งอัปเดตเว็บ) · pubStatus
 */

var PUB_TOKEN_PASTE = '';   // ← วางโทเค็นชั่วคราว แล้ว Run pubSaveToken แล้วลบออกให้เหลือ ''

var PUB = {
  SHEET_ID: '1O52VmEvmzIz1wbf4T3vXokQnnrbQNES92wP5WVBEdCY',   // Mera Inventory
  DB: 'Product Database',
  FORM_TABS: /^(Form Responses|Product Responses)/i,          // แท็บคำตอบฟอร์มลงสินค้า (ทุกฟอร์ม)
  IMG_HEAD: /รูป|image|photo/i,                                 // คอลัมน์ที่มีรูป
  SKIP_HEAD: /qr|คิวอาร์|รับเงิน|บัญชี/i,                         // ห้ามเปิดแชร์: QR รับเงิน / ข้อมูลบัญชีของแบรนด์
  REPO: 'Mera-offiacial/mera-offiacial.github.io',
  WORKFLOW: 'pages.yml',
  MIN_GAP_MS: 3 * 60 * 1000                                     // สั่งอัปเดตเว็บห่างกันอย่างน้อย 3 นาที
};

/* ---------- ติดตั้ง ---------- */
// เก็บโทเค็นลง Script Properties (ไม่ขึ้นในหน้าตั้งค่าที่เต็มแล้วก็เก็บได้)
function pubSaveToken() {
  var t = String(PUB_TOKEN_PASTE || '').trim();
  if (!t) { console.log('ยังไม่ได้วางโทเค็นใน PUB_TOKEN_PASTE · มีโทเค็นเก็บไว้แล้ว: ' + (PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN') ? 'ใช่' : 'ไม่')); return; }
  PropertiesService.getScriptProperties().setProperty('GITHUB_TOKEN', t);
  console.log('เก็บโทเค็นแล้ว ✓ ตอนนี้ลบโทเค็นใน PUB_TOKEN_PASTE ให้เหลือ \'\' แล้วกด Save');
}

function pubSetup() {
  if (String(PUB_TOKEN_PASTE || '').trim()) pubSaveToken();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'pubTick') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('pubTick').timeBased().everyMinutes(5).create();
  var r = pubShareAll();
  pubUnshareQr();
  pubSet_({ dbCount: pubDbCount_() });
  var d = pubDeployNow();
  console.log('ตั้ง trigger ทุก 5 นาทีแล้ว · เปิดแชร์ ' + r.shared + ' ไฟล์ · แชร์ไม่ได้ ' + r.failed + ' ไฟล์ · อัปเดตเว็บ: ' + d);
}

/* ---------- ทุก 5 นาที ---------- */
function pubTick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var r = pubShareNew_();
    var count = pubDbCount_(), before = Number(pubGet_().dbCount || 0);
    var dbChanged = count !== before;
    if (dbChanged) pubSet_({ dbCount: count });
    if (dbChanged || r.shared > 0 || pubGet_().pending) {
      var res = pubDeploy_(false);
      pubSet_({ pending: res !== 'ok' });   // ไม่สำเร็จ / ยังไม่ถึงเวลา → ลองรอบหน้า
      console.log('สินค้า ' + before + ' → ' + count + ' · เปิดแชร์ใหม่ ' + r.shared + ' · อัปเดตเว็บ: ' + res);
    }
  } finally { lock.releaseLock(); }
}

/* ---------- เปิดแชร์รูป ---------- */
// ทุกแถวของทุกแท็บคำตอบฟอร์ม (Run เองได้)
function pubShareAll() { return pubShare_(true); }
// เฉพาะแถวใหม่ตั้งแต่รอบก่อน (+ ย้อน 5 แถวเผื่อมีคนแก้คำตอบ)
function pubShareNew_() { return pubShare_(false); }

function pubShare_(all) {
  var ss = SpreadsheetApp.openById(PUB.SHEET_ID), rows = pubGet_().rows || {};
  var out = { shared: 0, already: 0, failed: 0, failedIds: [] };
  ss.getSheets().forEach(function (sh) {
    if (!PUB.FORM_TABS.test(sh.getName())) return;
    var last = sh.getLastRow(), lc = sh.getLastColumn();
    if (last < 2 || lc < 1) return;
    var heads = sh.getRange(1, 1, 1, lc).getValues()[0];
    var cols = []; heads.forEach(function (h, i) { h = String(h || ''); if (PUB.IMG_HEAD.test(h) && !PUB.SKIP_HEAD.test(h)) cols.push(i); });
    if (!cols.length) return;
    var key = String(sh.getSheetId()), done = Number(rows[key] || 1);
    var from = all ? 2 : Math.max(2, done - 5);
    if (from > last) return;
    var vals = sh.getRange(from, 1, last - from + 1, lc).getValues();
    vals.forEach(function (row) {
      cols.forEach(function (c) {
        pubDriveIds_(row[c]).forEach(function (id) {
          var s = pubShareFile_(id);
          if (s === 'shared') out.shared++; else if (s === 'already') out.already++;
          else { out.failed++; out.failedIds.push(id); }
        });
      });
    });
    rows[key] = last + 1;
  });
  pubSet_({ rows: rows });
  if (out.failed) console.warn('แชร์ไม่ได้ ' + out.failed + ' ไฟล์: ' + out.failedIds.slice(0, 20).join(', '));
  return out;
}

// ลิงก์ Drive ในช่อง (หลายลิงก์คั่นด้วย , หรือขึ้นบรรทัดใหม่) → รายการ File ID · ไม่เอาลิงก์โฟลเดอร์
function pubDriveIds_(v) {
  var s = String(v || ''), ids = [], re = /drive\.google\.com\/(?:open\?id=|file\/d\/|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{20,})/g, m;
  while ((m = re.exec(s))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
  return ids;
}

function pubShareFile_(id) {
  var cache = CacheService.getScriptCache(), k = 'pub_ok_' + id;   // จำไฟล์ที่เช็กแล้ว 6 ชม. (ไม่ใช้ Script Properties)
  if (cache.get(k)) return 'already';
  try {
    var f = DriveApp.getFileById(id);
    var acc = f.getSharingAccess(), per = f.getSharingPermission();
    var open = (acc === DriveApp.Access.ANYONE_WITH_LINK || acc === DriveApp.Access.ANYONE) &&
      per !== DriveApp.Permission.NONE;
    if (!open) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    cache.put(k, '1', 21600);
    return open ? 'already' : 'shared';
  } catch (e) {
    console.warn('แชร์ไม่ได้ ' + id + ': ' + e);
    return 'failed';
  }
}

// ปิดแชร์รูป QR รับเงินของแบรนด์ (ให้เหลือเฉพาะคนที่ได้รับสิทธิ์) · pubSetup เรียกให้ · Run เองซ้ำได้
function pubUnshareQr() {
  var ss = SpreadsheetApp.openById(PUB.SHEET_ID), out = { closed: 0, private: 0, failed: 0 };
  ss.getSheets().forEach(function (sh) {
    if (!PUB.FORM_TABS.test(sh.getName())) return;
    var last = sh.getLastRow(), lc = sh.getLastColumn();
    if (last < 2 || lc < 1) return;
    var heads = sh.getRange(1, 1, 1, lc).getValues()[0], cols = [];
    heads.forEach(function (h, i) { if (PUB.SKIP_HEAD.test(String(h || ''))) cols.push(i); });
    if (!cols.length) return;
    sh.getRange(2, 1, last - 1, lc).getValues().forEach(function (row) {
      cols.forEach(function (c) {
        pubDriveIds_(row[c]).forEach(function (id) {
          try {
            var f = DriveApp.getFileById(id);
            if (f.getSharingAccess() === DriveApp.Access.PRIVATE) { out.private++; return; }
            f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); out.closed++;
          } catch (e) { out.failed++; console.warn('ปิดแชร์ QR ไม่ได้ ' + id + ': ' + e); }
        });
      });
    });
  });
  console.log('QR รับเงิน: ปิดแชร์ ' + out.closed + ' · เป็นส่วนตัวอยู่แล้ว ' + out.private + ' · ทำไม่ได้ ' + out.failed);
  return out;
}

/* ---------- สั่งอัปเดตเว็บ ---------- */
function pubDeployNow() { return pubDeploy_(true); }

function pubDeploy_(force) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('GITHUB_TOKEN');
  if (!token) { console.warn('ยังไม่ได้ใส่ GITHUB_TOKEN ใน Script Properties · ข้ามการอัปเดตเว็บ'); return 'no-token'; }
  var lastAt = Number(pubGet_().lastDeploy || 0);
  if (!force && Date.now() - lastAt < PUB.MIN_GAP_MS) return 'wait';
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + PUB.REPO + '/actions/workflows/' + PUB.WORKFLOW + '/dispatches', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    payload: JSON.stringify({ ref: 'main' })
  });
  var code = res.getResponseCode();
  if (code === 204) { pubSet_({ lastDeploy: Date.now() }); return 'ok'; }
  console.warn('GitHub ตอบ ' + code + ': ' + res.getContentText().slice(0, 300) +
    (code === 401 || code === 403 || code === 404 ? ' → เช็กโทเค็น (หมดอายุ? สิทธิ์ Actions = Read and write? เลือก repo ถูกไหม?)' : ''));
  return 'error ' + code;
}

/* ---------- อื่น ๆ ---------- */
// สถานะทั้งหมดเก็บใน Script Property เดียว (pub_state) ไม่ให้หน้าตั้งค่ารก
function pubGet_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('pub_state') || '{}'); } catch (e) { return {}; }
}
function pubSet_(patch) {
  var s = pubGet_(); Object.keys(patch).forEach(function (k) { s[k] = patch[k]; });
  PropertiesService.getScriptProperties().setProperty('pub_state', JSON.stringify(s));
}
function pubDbCount_() {
  var sh = SpreadsheetApp.openById(PUB.SHEET_ID).getSheetByName(PUB.DB), n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  return sh.getRange(2, 1, n, 1).getValues().filter(function (r) { return /^MRA\d+$/i.test(String(r[0]).trim()); }).length;
}

function pubStatus() {
  var p = PropertiesService.getScriptProperties(), st = pubGet_();
  var triggers = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'pubTick'; }).length;
  console.log('trigger pubTick: ' + triggers + ' · GITHUB_TOKEN: ' + (p.getProperty('GITHUB_TOKEN') ? 'มี' : 'ยังไม่มี') +
    ' · สินค้าใน Product Database: ' + st.dbCount +
    ' · อัปเดตเว็บล่าสุด: ' + (st.lastDeploy ? new Date(Number(st.lastDeploy)) : '-') +
    ' · ค้างอัปเดต: ' + (st.pending ? 'ใช่' : 'ไม่'));
}
