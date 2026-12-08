// ทดสอบส่วนเพิ่ม 9 ธ.ค.: คนดูสินค้า/แบรนด์, แจ้งเตือน, ข้อความ LINE · node test_dash_alerts.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
function sheet(name, headRow, head, rows, id) {
  const g = []; for (let i = 1; i < headRow; i++) g.push([]); g.push(head); rows.forEach(r => g.push(r));
  return { name, g, getSheetId: () => id || 1,
    getLastRow: () => g.length, getLastColumn: () => Math.max(...g.map(r => r.length)), getMaxRows: () => Math.max(1000, g.length),
    insertRowsAfter() {}, setFrozenRows() {},
    getRange(r, c, nr = 1, nc = 1) {
      if (typeof r === 'string') return { setNumberFormat() { return this; } };
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const row = g[r - 1 + i] || []; const v = row[c - 1 + j]; return v === undefined ? '' : v; })),
        setValues(v) { v.forEach((row, i) => { g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((x, j) => g[r - 1 + i][c - 1 + j] = x); }); return this; },
        setValue(x) { (g[r - 1] = g[r - 1] || [])[c - 1] = x; return this; },
        setFontWeight() { return this; }, sort() {},
      };
    } };
}
const J = x => JSON.parse(JSON.stringify(x));
const pad = n => String(n).padStart(2, '0');
const bkkDay = (d) => { const t = new Date(d.getTime() + 7 * 3600e3); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); };
const NOW = Date.now(), today = bkkDay(new Date(NOW));
const addDay = (s, n) => { const p = s.split('-').map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return t.toISOString().slice(0, 10); };
const at = (day, hh) => new Date(day + 'T' + pad(hh) + ':00:00+07:00');
const Y = addDay(today, -1), Y2 = addDay(today, -2);

// Traffic
const TH = ['Time','Event','Source','Medium','Campaign','Content','This Visit Via','First Source','First Campaign','Visitor ID','Session ID','LINE User ID','Member ID','Product / Deal','Brand','Order ID','Order Total (฿)'];
const tv = (day, hh, ev, src, vid, prod, brand) => [at(day, hh), ev, src, '', '', '', '', '', '', vid, 's', '', '', prod || '', brand || ''];
const traffic = [
  tv(Y, 10, 'visit', 'instagram', 'v1'), tv(Y, 10, 'view', 'instagram', 'v1', 'Mini Tote', 'Narris'),
  tv(Y, 11, 'view', 'instagram', 'v1', 'Mini Tote', 'Narris'), tv(Y, 12, 'visit', 'tiktok', 'v2'),
  tv(Y, 12, 'view', 'tiktok', 'v2', 'Mini Tote', 'narris'),           // ตัวเล็ก/ใหญ่ต่างกันยังนับรวม
  tv(Y, 13, 'view', 'tiktok', 'v2', 'Linen Shirt', 'Lama.clubb'),
  tv(Y, 14, 'view', 'tiktok', 'v2', 'Add LINE OA'),                   // ไม่ใช่สินค้า
  tv(Y, 15, 'view', 'direct', 'test-x', 'Mini Tote', 'Narris'),       // เครื่องทดสอบ
  tv(Y2, 9, 'visit', 'instagram', 'v3'), tv(Y2, 9, 'view', 'instagram', 'v3', 'Mini Tote', 'Narris'),
];
// Activity_Log (ว่าง)
const AH = ['Activity ID','Timestamp','Campaign ID','Customer ID','Customer Name','Channel','Event Type','Stage','Result','Drop Reason','Owner','Notes','Match Group','Message Type'];
// Product Database
const PH = ['SKU','Brand','Product Name','Size','Color','Stock','Original Price','Sale Price','Product Status','Product Category'];
const prods = [
  ['MRA101','Narris','Mini Tote','-','ครีม',6,1290,590,'Active','กระเป๋า'], ['MRA102','Narris','Mini Tote','-','ดำ',4,1290,590,'Active','กระเป๋า'],
  ['MRA103','Narris','Soft boston','-','Yellow',0,990,450,'Active','กระเป๋า'], ['MRA201','Lama.clubb','Linen Shirt','M','ขาว',5,890,290,'Active','เสื้อ'],
  ['MRA202','Lama.clubb','Old Thing','M','ขาว',5,890,390,'Inactive','เสื้อ'], ['MRA001','Narris','Mini Tote','-','ครีม',1,0,0,'','กระเป๋า'],
];
// Web Orders
const WH = ['Order ID','Created At','Status','Total','Items JSON','SKU','Qty','Unit Price'];
const orders = [
  ['MO-0101', at(Y, 16), 'Paid', 1180, JSON.stringify([{ sku: 'MRA101', qty: 1, unit: 590 }, { sku: 'mra102', qty: 1, unit: 590 }]), '', '', ''],
  ['MO-0102', at(Y, 17), 'Cancelled', 590, JSON.stringify([{ sku: 'MRA101', qty: 1, unit: 590 }]), '', '', ''],
  ['MO-0103', at(Y, 18), 'Pending Slip', 390, '', 'MRA201', 1, 390],
];
// Product Edits
const EH = ['Request ID','Created At','Brand','Product','Changes','Status','Admin Note','Decided At','Result','Brand Notified','Payload'];
const edits = [
  ['PE-0040', new Date(NOW - 50 * 36e5), 'Narris', 'Mini Tote', 'สินค้าใหม่ · กระเป๋า\nราคาเดิม 1290 → ขายบนมีร่า 590 บาท (ลด 54%)', 'Approved', '', at(Y2, 23), 'ok', 'Sent', JSON.stringify({ type: 'new', brand: 'Narris', product: 'Mini Tote' })],
  ['PE-0041', new Date(NOW - 18 * 36e5), 'Lama.clubb', 'Linen Shirt', 'ราคาขาย 450 → 390', 'Pending', '', '', '', '', JSON.stringify({ type: 'edit', brand: 'Lama.clubb', product: 'Linen Shirt' })],
  ['PE-0042', new Date(NOW - 12 * 36e5), 'Narris', 'Mini Bag', 'สินค้าใหม่ · กระเป๋า', '', '', '', '', '', JSON.stringify({ type: 'new', brand: 'Narris', product: 'Mini Bag' })],
  ['PE-0039', new Date(NOW - 99 * 36e5), 'Narris', 'X', 'x', 'Rejected', 'no', new Date(), 'ไม่ผ่าน', 'Sent', '{}'],
];
// Stock Log
const LH = ['Time','Brand','SKU','Product','Color','Size','Before','Change','After','Remaining After','Note','Client Ref','Admin Notified'];
const logs = [
  [at(Y2, 10), 'Narris', 'MRA101', 'Mini Tote', 'ครีม', '-', 5, 1, 6, 6, '', 'a', 'Sent'],
  [at(Y, 13), 'Narris', 'MRA103', 'Soft boston', 'Yellow', '-', 2, -2, 0, 0, 'ขายหน้าร้าน', 'b', 'Sent'],
  [at(Y, 13), 'Narris', 'MRA102', 'Mini Tote', 'ดำ', '-', 3, 1, 4, 4, '', 'b', 'Sent'],
];
const BH = ['Brand Name','LINE Group ID','Active','Portal Key'];
const brands = [['Narris','Cnarris',true,'k'.repeat(32)], ['Lama.clubb','Clama',true,''], ['Kome.offi','',true,'']];
const SH = [['Key','Value']];

const MH = ['Customer ID','LINE User ID','LINE Display Name','Nickname','Source','Referred By','Category','Budget (฿)','Size','Consent','Profile Status','Signup At','Phone','Address','Credit Balance (฿)','Satisfaction','Max Wait Days','Joins','Deposits Paid','Paid Orders','Cancels','Last Active','Notes','Age','Gender','Province','Occupation','Monthly Income','Living Area','Monthly Fashion Budget','Notify','Picture','Profile Version','Language','Last Seen','OA Friend','Privacy Consent At','Marketing Consent At','Policy Version','Member Status','Profile Completed At','Orders Count'];
const mrow = (id, name, cat, bud, size, consent, st, at, extra) => { const r = MH.map(() => ''); Object.assign(r, { 0: id, 2: name, 6: cat, 7: bud, 8: size, 9: consent, 10: st, 11: at, 12: '0812345678', 13: 'บ้านเลขที่ 1' }); Object.keys(extra || {}).forEach(k => r[MH.indexOf(k)] = extra[k]); return r; };
const dmy = (day, t) => { const p = day.split('-'); const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return p[2] + '-' + M[+p[1] - 1] + '-' + p[0].slice(2) + ' ' + t; };
const members = [
  mrow('MR0001', 'a', 'ทุกหมวด', '300-500', 'M', 'Yes', 'Complete', '24-Sep-26 11:18', { 'Source': 'Instagram', 'Age': '18–23', 'Orders Count': '2' }),
  mrow('MR0002', 'b', 'เสื้อ, เครื่องประดับ', '<300', 'S', 'No', 'Complete', dmy(Y, '13:57'), { 'Nickname': 'บี', 'Age': '24–29' }),
  mrow('MR0003', 'c', '', '', '', '', 'Partial', dmy(Y, '20:05'), {}),
  mrow('MR0004', 'd', 'กระเป๋า', '700+', '-', 'Yes', 'Complete', dmy(Y2, '09:00'), { 'Referred By': 'MR0001' }),
  mrow('TEST01', 't', 'ทุกหมวด', '<300', 'M', 'Yes', 'Complete', dmy(Y, '10:00'), {}),
];
const kpi = { Traffic: sheet('Traffic', 4, TH, traffic), Activity_Log: sheet('Activity_Log', 4, AH, []), Members: sheet('Members', 4, MH, members, 55) };
const inv = { 'Product Database': sheet('Product Database', 1, PH, prods), 'Web Orders': sheet('Web Orders', 1, WH, orders),
  'Product Edits': sheet('Product Edits', 1, EH, edits, 77), 'Stock Log': sheet('Stock Log', 1, LH, logs, 88),
  'Brand Master': sheet('Brand Master', 1, BH, brands), 'Web Settings': sheet('Web Settings', 1, SH[0], [['Dash Brand Weekly', 'TRUE']]) };
const kss = { getUrl: () => 'https://docs/kpi', getSheetByName: n => kpi[n] || null, insertSheet: n => (kpi[n] = sheet(n, 4, [], [])) };
const iss = { getSheetByName: n => inv[n] || null, getUrl: () => 'https://docs/inv', insertSheet: n => (inv[n] = sheet(n, 1, [], [])) };
const pushes = [], props = {};
const ctx = {
  console: { log() {}, warn: console.warn, error: console.error }, JSON, Math, Date, Number, String, Object, Array, RegExp, isNaN, isFinite,
  SpreadsheetApp: { openById: () => kss, newDataValidation: () => ({ requireValueInList: () => ({ build: () => ({}) }) }) },
  Utilities: { sleep() {}, formatDate: (d) => bkkDay(d) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  webSS_: () => iss,
  webHeads_: (sh) => sh.g[0].map(x => String(x).trim()),
  webErr_: (c, m) => { const e = new Error(m); e.code = c; return e; },
  webProp_: (k, d) => ({ LINE_CHANNEL_ACCESS_TOKEN: 'tok', ADMIN_GROUP_ID: 'Cadmin' })[k] || d,
  webWithLock_: f => f(),
  admRequire_: () => ({ by: 't' }),
  UrlFetchApp: { fetch: (url, o) => { if (/push/.test(url)) { pushes.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => '{}' }; } return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'ready', followers: 10, blocks: 1 }) }; } },
  ScriptApp: { getProjectTriggers: () => [], deleteTrigger() {}, WeekDay: { MONDAY: 1 },
    newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, onWeekDay: () => t, everyHours: () => t, forSpreadsheet: () => t, onEdit: () => t, create() {} }; return t; } },
};
vm.createContext(ctx);
const dir = __dirname;
// Web_BrandStock.gs (bstEditRows_, bstNotifyText_, BST, …) + Web_Dash.gs
vm.runInContext(fs.readFileSync(dir + '/Web_BrandStock.gs', 'utf8'), ctx);
vm.runInContext(fs.readFileSync(dir + '/Web_Dash.gs', 'utf8'), ctx);

// ---------- adminDash: products ----------
let r = ctx.dashGet_(Y, Y, true);
const P = r.products;
assert.deepStrictEqual(J(P.totals), { views: 4, people: 2, sold: 3, amount: 1570, live: 3, liveViewed: 2 }, JSON.stringify(P.totals));
const tote = P.items.find(x => x.name === 'Mini Tote');
assert.strictEqual(tote.brand, 'Narris');
assert.strictEqual(tote.views, 3); assert.strictEqual(tote.people, 2); assert.strictEqual(tote.sold, 2);
assert.deepStrictEqual(J(tote.colors), { 'ครีม': 1, 'ดำ': 1 });
assert.strictEqual(tote.sources[0].name, 'instagram'); assert.strictEqual(tote.sources[0].pct, 67);
const shirt = P.items.find(x => x.name === 'Linen Shirt'); assert.strictEqual(shirt.sold, 1); assert.strictEqual(shirt.amount, 390);
assert.strictEqual(P.items[0].name, 'Mini Tote');
const nb = P.brands.find(b => b.brand === 'Narris');
assert.strictEqual(nb.views, 3); assert.strictEqual(nb.live, 2); assert.strictEqual(nb.prevViews, 1); assert.strictEqual(nb.amount, 1180);
assert.ok(!P.items.some(x => x.name === 'Add LINE OA'));
// ---------- alerts ----------
const A = r.alerts;
assert.deepStrictEqual(J(A.pending.map(x => x.id)), ['PE-0041', 'PE-0042']);    // รอนานสุดก่อน · ว่าง = Pending
assert.strictEqual(A.pending[1].kind, 'new'); assert.strictEqual(A.pending[0].waitH, 18);
assert.ok(/#gid=77&range=A3$/.test(A.pending[0].link), A.pending[0].link);
assert.strictEqual(A.stock.length, 2);                                       // เฉพาะเมื่อวาน
assert.strictEqual(A.stock.filter(s => s.kind === 'oos').length, 1);
assert.strictEqual(A.stock.find(s => s.kind === 'oos').variant, 'Yellow');
r = ctx.dashGet_(Y2, Y, true); assert.strictEqual(r.alerts.stock.length, 3);

// ---------- LINE: สรุปรายวัน ----------
const daily = ctx.dashDailyText_(Y);
console.log(daily + '\n');
assert.ok(/📊 สรุปเมื่อวาน/.test(daily));
assert.ok(/คนเข้าเว็บ 2 คน \(\+100%\)/.test(daily), 'visitors vs prev day');
assert.ok(/ดูสินค้า 4 ครั้ง · 2 คน/.test(daily));
assert.ok(/1\. Mini Tote · Narris\n    3 ครั้ง · ขาย 2/.test(daily));
assert.ok(/⏳ รอทีมอนุมัติ 2 รายการ/.test(daily) && /PE-0041 Lama.clubb · แก้ข้อมูล Linen Shirt \(รอ 18 ชม.\)/.test(daily));
assert.ok(/⚠️ ของหมดเมื่อวาน 1 SKU\n• Soft boston · Yellow \(Narris\)/.test(daily));
ctx.dashMorning();
assert.strictEqual(pushes.length, 1); assert.strictEqual(pushes[0].to, 'Cadmin');
// ปิดได้ใน Web Settings
inv['Web Settings'].g.push(['Dash Daily LINE', 'FALSE']); ctx.dashMorning(); assert.strictEqual(pushes.length, 1);

// ---------- ไม่มีข้อความถึงกลุ่มแบรนด์ ----------
assert.strictEqual(typeof ctx.dashBrandWeekly, 'undefined');
assert.strictEqual(typeof ctx.dashBrandDay1, 'undefined');

// ---------- waiting list ----------
const W = ctx.dashGet_(Y, Y, true).waitlist;
assert.ok(W.ready);
assert.deepStrictEqual(J([W.all.added, W.all.done, W.all.partial, W.all.bought, W.all.consent]), [4, 3, 1, 1, 2]);
assert.deepStrictEqual(J([W.range.added, W.range.done, W.range.partial]), [2, 1, 1]);   // แอดเมื่อวาน (ไม่นับ TEST)
assert.strictEqual(W.prevAdded, 1);
const wc = c => W.all.cats.find(x => x.name === c);
assert.deepStrictEqual(J([wc('เสื้อ').people, wc('เสื้อ').live]), [2, 1]);         // ทุกหมวด + เสื้อ · Linen Shirt
assert.deepStrictEqual(J([wc('กระเป๋า').people, wc('กระเป๋า').live]), [2, 2]);
assert.deepStrictEqual(J([wc('เครื่องประดับ').people, wc('เครื่องประดับ').live]), [2, 0]);
assert.deepStrictEqual(J(W.all.budget.map(b => [b.people, b.web])), [[1, 1], [1, 1], [0, 1], [1, 0]]);
assert.strictEqual(W.all.dists.find(d => d.title === 'มาจากช่องทาง').rows.find(r => r.label === 'เพื่อนชวน').n, 1);
assert.strictEqual(W.latest[0].id, 'MR0003'); assert.strictEqual(W.latest[0].time, '20:05');
assert.strictEqual(W.latest.find(p => p.id === 'MR0002').name, 'บี');
assert.ok(!JSON.stringify(W).includes('0812345678') && !JSON.stringify(W).includes('บ้านเลขที่'), 'no phone/address');
assert.ok(/#gid=55$/.test(W.sheetUrl));
assert.strictEqual(ctx.dashBudget_('300-500'), '300–500'); assert.strictEqual(ctx.dashBudget_('<300'), 'ต่ำกว่า 300');
assert.strictEqual(ctx.dashBudget_('501-700'), '501–700'); assert.strictEqual(ctx.dashBudget_('700+'), '700 ขึ้นไป'); assert.strictEqual(ctx.dashBudget_(''), '');
// route ยังเหมือนเดิม
assert.strictEqual(ctx.webDashRoute_({ action: 'x' }), null);
assert.ok(ctx.webDashRoute_({ action: 'adminDash', from: Y, to: Y }).products);
ctx.dashSetup(); ctx.dashPreview();
assert.ok(pushes.every(p => p.to === 'Cadmin'), 'only admin group gets messages');
console.log('ALL PASS');
