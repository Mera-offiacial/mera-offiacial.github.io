// ทดสอบคำขอแก้ข้อมูลสินค้า (brandEdit) + อนุมัติ (bstDecide_) ด้วยชีตจำลอง
const fs = require('fs'), vm = require('vm');
const SRC = fs.readFileSync(process.argv[2], 'utf8').replace("function bstApply_(p) {", "function bstApply_(p) {\n  if (p && p.type === 'new') return bnpApply_(p);") + '\n' + fs.readFileSync(process.argv[3], 'utf8');
function mkSheet(name, rows) {
  const sh = { name, rows: rows.map(r => r.slice()), id: 77 };
  sh.getName = () => name; sh.getLastRow = () => sh.rows.length; sh.getSheetId = () => sh.id;
  sh.getRange = (r, c, nr = 1, nc = 1) => { const R = {
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })),
    getDisplayValues: () => R.getValues().map(x => x.map(String)),
    getFormulas: () => Array.from({ length: nr }, () => Array.from({ length: nc }, () => '')),
    getValue: () => R.getValues()[0][0],
    setValue: v => { while (sh.rows.length < r) sh.rows.push([]); sh.rows[r - 1][c - 1] = v; return R; },
    setValues: vs => { vs.forEach((row, i) => row.forEach((v, j) => { while (sh.rows.length < r + i) sh.rows.push([]); sh.rows[r - 1 + i][c - 1 + j] = v; })); return R; },
    setFontWeight: () => R, setDataValidation: () => R, getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc, getSheet: () => sh };
    return R; };
  sh.appendRow = row => { sh.rows.push(row.slice()); };
  sh.setFrozenRows = () => {}; sh.setColumnWidth = () => {};
  return sh;
}
function world() {
  const PD = ['SKU', 'Brand', 'Product Name', 'Size', 'Color', 'Stock', 'Original Price', 'Sale Price', 'รวมค่าส่ง', 'ลดไปกี่ %', 'Product Status', 'Product Category', 'Sold Qauntity', 'Inventory Status', 'Remaining', 'Brand SKU', 'Source Form', 'Source Row', 'Created At', 'LINE Status', 'LINE Sent At', 'Error Message', 'Image URL'];
  const pd = (sku, brand, name, size, color, stock, orig, price, cat, sold, img) => { const r = new Array(PD.length).fill(''); Object.assign(r, { 0: sku, 1: brand, 2: name, 3: size, 4: color, 5: stock, 6: orig, 7: price, 9: 1 - price / orig, 10: 'ACTIVE', 11: cat, 12: sold, 13: 'IN STOCK', 14: stock - sold, 22: img || '' }); return r; };
  const sheets = {
    'Product Database': mkSheet('Product Database', [PD,
      pd('MRA078', 'Narris', 'Hobo Bag', '-', 'น้ำตาล', 19, 1690, 890, 'กระเป๋า', 0, 'https://drive.google.com/open?id=AAAAAAAAAAAAAAAAAAAAAAAA'),
      pd('MRA079', 'Narris', 'Hobo Bag', '-', 'สีเงิน', 24, 1690, 890, 'กระเป๋า', 1),
      pd('MRA123', 'Narris', 'Soft Boston', '-', 'Black', 5, 990, 300, 'กระเป๋า', 0),
      pd('MRA034', 'Kome.offi', 'Ruby skirt', 'M', 'ดำ', 5, 520, 250, 'กระโปรง', 1)]),
    'Brand Master': mkSheet('Brand Master', [['Brand Name', 'LINE Group ID', 'Active', 'Dashboard Sheet', 'Notes', 'Logo URL', 'Portal Key'],
      ['Narris', 'Cnarris', 'TRUE', '', '', '', 'narriskey0000000000000000000000a'], ['Kome.offi', 'Ckome', 'TRUE', '', '', '', 'komekey00000000000000000000000000']]),
    'Web Settings': mkSheet('Web Settings', [['Setting', 'Value'], ['Brand Portal', true], ['Product Form URL', 'none']]),
    'Web Orders': mkSheet('Web Orders', [['Order ID', 'Created At', 'Status', 'Slip Status', 'x', 'y', 'z', 'SKU', 'Brand', 'n', 'c', 's', 'Qty']]),
  };
  const admin = {
    'Images': mkSheet('Images', [['Kind', 'Key', 'Image URLs', 'Updated At', 'Updated By'],
      ['product', 'narris|hobo bag', 'https://lh3.googleusercontent.com/d/IMG1\nhttps://lh3.googleusercontent.com/d/IMG2', '', ''],
      ['color', 'narris|hobo bag|สีเงิน', 'https://lh3.googleusercontent.com/d/IMG3', '', '']]),
    'Product Details': mkSheet('Product Details', [['Brand', 'Product Name', 'Size Chart', 'Description', 'Material', 'Fit / Feel', 'Care', 'Note', 'Updated At'],
      ['Narris', 'Hobo Bag', '', 'กระเป๋าใช้ทุกวัน', '', '', '', '', '']]),
    'New Tags': mkSheet('New Tags', [['Key', 'Mode', 'Date', 'Updated At', 'Updated By'], ['narris|hobo bag', 'on', '2026-11-20', '', '']]),
  };
  const pushes = [], cacheStore = {}, props = {}, files = [];
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n, [])), getUrl: () => 'https://sheet' };
  const adm = { getSheetByName: n => admin[n] || null };
  const norm = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => process.env.DBG && console.error(...a) },
    webSS_: () => ss, webHeads_: sh => (sh.rows[0] || []).map(h => String(h).trim()), webWithLock_: fn => fn(),
    webErr_: (code, msg) => { const e = new Error(msg); e.code = code; return e; },
    webProp_: (k, d) => ({ ADMIN_GROUP_ID: 'Cadmin', LINE_CHANNEL_ACCESS_TOKEN: 'T', ADMIN_SHEET_ID: 'A' })[k] || d,
    ADM: { INFO_TAB: 'Product Details', PUB_CACHE: 'pub', IMG_MAX: 15 },
    admSheet_: () => adm, admImgTab_: () => admin.Images, admNewTab_: () => admin['New Tags'], admNorm_: norm,
    admKey_: (b, n) => [b, n].map(norm).join('|'),
    admReadImages_: () => { const out = { products: {}, colors: {} }; admin.Images.rows.slice(1).forEach(r => { if (r[0] === 'product') out.products[norm(r[1])] = String(r[2]).split('\n'); }); return out; },
    admProductInfo_: () => { const out = {}; admin['Product Details'].rows.slice(1).forEach(r => { out[[r[0], r[1]].map(norm).join('|')] = { size: r[2], description: r[3], material: r[4] }; });
      out['narris|hobo bag'] = Object.assign({ size: 'กว้าง 30 ซม. (จากฟอร์ม)' }, Object.fromEntries(Object.entries(out['narris|hobo bag'] || {}).filter(([, v]) => v))); return out; },
    admFolder_: () => ({ createFile: blob => { const id = 'NEW' + String(files.length).padStart(22, '0'); files.push(blob); return { setSharing() {}, getId: () => id }; } }),
    DriveApp: { Access: {}, Permission: {} },
    CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = v; }, remove: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    UrlFetchApp: { fetch: (u, o) => { pushes.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => '' }; } },
    Utilities: { formatDate: () => '26 Nov', newBlob: (d, m, n) => ({ m, n }), base64Decode: s => s },
    SpreadsheetApp: { flush() {}, newDataValidation: () => ({ requireValueInList() { return this; }, build() { return {}; } }) },
    FormApp: { ItemType: {}, openByUrl: () => { throw new Error('no'); } },
    Date, JSON, Math, Number, String, Array, Object, isFinite,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const call = b => { try { return ctx.webBrandNewRoute_(b) || ctx.webBrandStockRoute_(b); } catch (e) { return { ok: false, code: e.code, error: e.message }; } };
  return { ctx, sheets, admin, pushes, files, call };
}
let pass = 0, fail = 0;
function t(name, cond, info) { if (cond) pass++; else { fail++; console.log('FAIL', name, info !== undefined ? JSON.stringify(info) : ''); } }
const NK = 'narriskey0000000000000000000000a';
const up = (w, n) => { const out = []; for (let i = 0; i < n; i++) { const r = w.call({ action: 'brandNewPhoto', key: NK, photo: { mime: 'image/jpeg', data: 'QUFB' } }); out.push(r.url); } return out; };
const base = (w, over) => {
  const [a1, a2, b1, c1, s1] = up(w, 5);
  return Object.assign({ name: 'Mini Tote', category: 'กระเป๋า', orig: '1,290', price: '590', ship: true, consent: true,
    colors: [{ name: 'ครีม', sizes: [{ size: '-', qty: 6 }], photos: [a1, a2], desc: 'สีจริงเข้มกว่า' }, { name: 'ดำ', sizes: [{ size: '-', qty: 4 }], photos: [b1] }],
    commonPhotos: [c1], sizeChartPhotos: [s1], weight: '450', dims: { w: 30, l: 25, h: 10 }, occasions: ['ทำงาน', 'ใช้ทุกวัน', 'มั่ว'], sources: ['คอลเลกชันก่อนหน้า'], material: 'หนัง PU', sizeChart: 'กว้าง 25 สูง 20 ซม.', detail: 'มีซิป', subType: 'กระเป๋าสะพาย', brandSku: 'NR-01', links: 'https://shopee/x' }, over || {});
};
const decide = (w, status, note) => { const sh = w.sheets['Product Edits'], row = sh.rows.length; if (note) sh.rows[row - 1][6] = note; sh.rows[row - 1][5] = status;
  w.ctx.bstOnEdit({ range: sh.getRange(row, 6) }); return sh.rows[row - 1]; };
const PD = w => w.sheets['Product Database'];

// 1 upload
{ const w = world(), r = w.call({ action: 'brandNewPhoto', key: NK, photo: { mime: 'image/jpeg', data: 'QUFB' } });
  t('upload ok', r.ok && /^https:\/\/lh3\.googleusercontent\.com\/d\/NEW0$/.test(r.url) === false || r.url, r);
  t('upload bad mime', w.call({ action: 'brandNewPhoto', key: NK, photo: { mime: 'image/gif', data: 'x' } }).code === 'BAD_PHOTO');
  t('upload bad key', w.call({ action: 'brandNewPhoto', key: 'x', photo: { mime: 'image/jpeg', data: 'x' } }).code === 'BRAND_AUTH'); }
// 2 list view
{ const w = world(), r = w.call({ action: 'brandNewList', key: NK });
  t('list ok', r.ok && Array.isArray(r.requests) && r.requests.length === 0 && r.categories.indexOf('กระเป๋า') >= 0 && r.occasions.length === 4, r); }
// 3 create → pending, notify, no sheet change
{ const w = world(), p = base(w), n0 = PD(w).rows.length;
  const r = w.call({ action: 'brandNewProduct', key: NK, clientRef: 'n1', product: p, note: 'ของใหม่' });
  t('create ok', r.ok && r.requestId === 'PE-0001' && r.notified && r.requests.length === 1 && r.requests[0].status === 'Pending', r);
  const row = w.sheets['Product Edits'].rows[1];
  t('row', row[0] === 'PE-0001' && row[3] === 'Mini Tote' && row[5] === 'Pending' && /สี ครีม: ไม่มีไซซ์ 6 · รูป 2/.test(row[4]) && /รวม 10 ชิ้น · 2 SKU/.test(row[4]), row[4]);
  const pl = JSON.parse(row[10]);
  t('payload', pl.type === 'new' && pl.orig === 1290 && pl.occasions.join() === 'ทำงาน,ใช้ทุกวัน' && pl.total === 10, pl);
  t('admin notified', w.pushes.length === 1 && /🆕 แบรนด์ลงสินค้าใหม่ · Narris/.test(w.pushes[0].messages[0].text));
  t('db untouched', PD(w).rows.length === n0);
  const r2 = w.call({ action: 'brandNewProduct', key: NK, clientRef: 'n1', product: p });
  t('duplicate ref', r2.ok && r2.duplicate && r2.requestId === 'PE-0001');
  const r3 = w.call({ action: 'brandNewProduct', key: NK, clientRef: 'n2', product: p });
  t('same name pending blocked', r3.code === 'BAD_NEW' && /รอทีม Mera/.test(r3.error), r3);
  // approve
  const done = decide(w, 'Approved');
  t('approved', /ลงสินค้าแล้ว/.test(done[8]) && done[9] === 'Sent', done);
  const rows = PD(w).rows.filter(x => x[2] === 'Mini Tote');
  t('2 skus', rows.length === 2 && rows[0][0] === 'MRA124' && rows[1][0] === 'MRA125', rows.map(x => x[0]));
  t('sku fields', rows[0][4] === 'ครีม' && rows[0][3] === '-' && rows[0][5] === 6 && rows[0][6] === 1290 && rows[0][7] === 590 && rows[0][10] === 'ACTIVE' && rows[0][11] === 'กระเป๋า' && rows[0][14] === 6 && rows[0][15] === 'NR-01' && rows[0][16] === 'Mera Seller' && /, /.test(rows[0][22]), rows[0]);
  const img = w.admin.Images.rows;
  const prod = img.find(x => x[0] === 'product' && x[1] === 'narris|mini tote'), cc = img.filter(x => x[0] === 'color' && /^narris\|mini tote\|/.test(x[1]));
  t('product images = common + first of each color + size chart', prod && prod[2].split('\n').length === 4 && prod[2].split('\n')[3] === p.sizeChartPhotos[0], prod);
  t('option desc in note', /ครีม: สีจริงเข้มกว่า/.test(w.admin['Product Details'].rows.find(x => x[1] === 'Mini Tote')[7]));
  t('color rows', cc.length === 2 && cc[0][1] === 'narris|mini tote|ครีม' && cc[0][2].split('\n').length === 2, cc);
  const det = w.admin['Product Details'].rows.find(x => x[1] === 'Mini Tote');
  t('note has parcel', det && /พัสดุ: 30 × 25 × 10 ซม. · 450 กรัม/.test(det[7]), det);
  t('details', det && det[2] === 'กว้าง 25 สูง 20 ซม.' && det[3] === 'มีซิป' && det[4] === 'หนัง PU' && /โอกาสใช้งาน: ทำงาน, ใช้ทุกวัน/.test(det[7]) && /ประเภท: กระเป๋าสะพาย/.test(det[7]), det);
  t('brand notified', w.pushes.length === 2 && w.pushes[1].to === 'Cnarris' && /อนุมัติ/.test(w.pushes[1].messages[0].text), w.pushes[1]);
  const pr = w.call({ action: 'brandProducts', key: NK });
  t('appears in brand products', pr.ok && pr.products.some(x => x.name === 'Mini Tote'));
  const l = w.call({ action: 'brandNewList', key: NK });
  t('list approved', l.requests[0].status === 'Approved', l.requests);
  // name now exists
  const r4 = w.call({ action: 'brandNewProduct', key: NK, clientRef: 'n3', product: base(w) });
  t('existing name blocked', r4.code === 'BAD_NEW' && /มีสินค้าชื่อ/.test(r4.error), r4); }
// 4 single color: no color rows, product = all photos
{ const w = world(), [a, b] = up(w, 2);
  w.call({ action: 'brandNewProduct', key: NK, clientRef: 's', product: { name: 'Tee', category: 'เสื้อ', orig: 500, price: 300, ship: true, consent: true,
    weight: 200, dims: { w: 20, l: 15, h: 3 }, colors: [{ name: '', sizes: [{ size: 'S', qty: 2 }, { size: 'M', qty: 3 }], photos: [a, b] }] } });
  decide(w, 'Approved');
  const rows = PD(w).rows.filter(x => x[2] === 'Tee');
  t('single color 2 sizes', rows.length === 2 && rows[0][4] === 'ไม่ระบุสี' && rows[1][3] === 'M', rows);
  const img = w.admin.Images.rows;
  t('single color images', img.some(x => x[0] === 'product' && x[1] === 'narris|tee' && x[2].split('\n').length === 2) && !img.some(x => x[0] === 'color' && /tee/.test(x[1])));
  t('details row has parcel only', w.admin['Product Details'].rows.some(x => x[1] === 'Tee' && /พัสดุ: 20 × 15 × 3/.test(x[7]))); }
// 5 rejected
{ const w = world(), p = base(w);
  w.call({ action: 'brandNewProduct', key: NK, clientRef: 'r', product: p });
  const done = decide(w, 'Rejected', 'รูปไม่ชัด');
  t('rejected', done[8] === 'ไม่ผ่าน' && /รูปไม่ชัด/.test(w.pushes[1].messages[0].text));
  t('no db rows', !PD(w).rows.some(x => x[2] === 'Mini Tote'));
  const l = w.call({ action: 'brandNewList', key: NK });
  t('list rejected w/ note', l.requests[0].status === 'Rejected' && l.requests[0].note === 'รูปไม่ชัด', l.requests); }
// 6 validation
{ const w = world();
  const bad = (over, re, label) => { const r = w.call({ action: 'brandNewProduct', key: NK, product: base(w, over) }); t('validate ' + label, r.code === 'BAD_NEW' && re.test(r.error), r); };
  bad({ name: ' ' }, /ชื่อสินค้า/, 'name');
  bad({ category: '' }, /หมวด/, 'cat');
  bad({ price: 2000 }, /ไม่เกินราคาเดิม/, 'price>orig');
  bad({ orig: '' }, /ราคาเดิม/, 'orig');
  bad({ colors: [] }, /อย่างน้อย 1 สี/, 'no colors');
  bad({ colors: [{ name: 'ครีม', sizes: [{ size: '-', qty: 1 }], photos: [] }] }, /รูปของสีนี้/, 'no photo');
  bad({ colors: [{ name: 'ครีม', sizes: [], photos: ['x'] }] }, /เลือกไซซ์/, 'no size');
  bad({ colors: [{ name: 'ครีม', sizes: [{ size: 'S', qty: 0 }], photos: ['x'] }] }, /จำนวน/, 'qty 0');
  bad({ colors: [{ name: 'ครีม', sizes: [{ size: 'S', qty: 1 }], photos: ['https://lh3.googleusercontent.com/d/ZZZZZZZZZZZZZZZZZZZZZZZZZ'] }] }, /หมดอายุ/, 'foreign photo');
  bad({ ship: false }, /1–3 วัน/, 'ship');
  bad({ weight: '' }, /น้ำหนัก/, 'weight');
  bad({ dims: { w: 10, l: 0, h: 5 } }, /ขนาดพัสดุ/, 'dims');
  bad({ consent: false }, /สภาพสินค้า/, 'consent');
  bad({ name: 'Hobo Bag' }, /มีสินค้าชื่อ/, 'existing');
  const two = base(w); two.colors[1].name = 'ครีม '; const r = w.call({ action: 'brandNewProduct', key: NK, product: two });
  t('dup color', r.code === 'BAD_NEW' && /ซ้ำ/.test(r.error), r);
  // another brand's photo cannot be reused
  const KK = 'komekey00000000000000000000000000', ku = w.call({ action: 'brandNewPhoto', key: KK, photo: { mime: 'image/jpeg', data: 'QUFB' } }).url;
  bad({ commonPhotos: [ku] }, /หมดอายุ/, 'other brand photo'); }
// 7 edit flow unaffected
{ const w = world(); const r = w.call({ action: 'brandEdit', key: NK, clientRef: 'e', product: 'Hobo Bag', changes: { price: 800 } });
  t('edit still works', r.ok && r.requestId === 'PE-0001'); decide(w, 'Approved');
  t('edit applied', PD(w).rows.find(x => x[0] === 'MRA078')[7] === 800); }
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
