// ทดสอบ Web_BrandReceipt.gs ด้วยชีตจำลอง + AI จำลอง (ข้อมูลสมมติทั้งหมด): node test_receipt.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const SRC = fs.readFileSync(__dirname + '/Web_BrandReceipt.gs', 'utf8');
function mkSheet(rows) {
  const sh = { rows: rows.map(r => r.slice()) };
  sh.getLastRow = () => sh.rows.length; sh.setFrozenRows = () => {}; sh.appendRow = r => sh.rows.push(r.slice().map(v => typeof v === 'string' ? v.replace(/^'/, '') : v));
  sh.getRange = (r, c, nr = 1, nc = 1) => { const R = {
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })),
    getDisplayValues: () => R.getValues().map(x => x.map(String)),
    setValue: v => { sh.rows[r - 1][c - 1] = typeof v === 'string' ? v.replace(/^'/, '') : v; return R; },
    setValues: vs => { vs.forEach((row, i) => { sh.rows[r - 1 + i] = sh.rows[r - 1 + i] || []; row.forEach((v, j) => { sh.rows[r - 1 + i][c - 1 + j] = v; }); }); return R; }, setFontWeight: () => R }; return R; };
  return sh;
}
const cust = (name, phone, address) => ({ name, phone, address });
function world(o = {}) {
  const w = { ships: [], ai: [], files: {}, http: 200, settings: Object.assign({ 'Receipt Reader': true }, o.settings) };
  w.orders = [['MO-0101', 'เอ ใจดี', '0811111111', '1 เขตวัฒนา กรุงเทพมหานคร 10110'], ['MO-0102', 'บี', '0822222222', 'อ.เมือง เชียงใหม่ 50200'], ['MO-0103', 'บี', '082-222-2222', 'อ.เมือง เชียงใหม่ 50200'],
    ['MO-0104', 'ซี', '0833333333', 'อ.เมืองขอนแก่น ขอนแก่น 40000'], ['MO-0105', 'ดี', '0844444444', 'อ.หาดใหญ่ สงขลา 90110']].map(x => ({ id: x[0], status: 'Awaiting Shipment', tracking: '', customer: cust(x[1], x[2], x[3]) }));
  const sheets = { 'Brand Payouts': mkSheet([['Order ID', 'Brand', 'Issue', 'Issue Note', 'Shipping Payout', 'Tracking Number', 'Shipping Company', 'Shipping Receipt URL'], ...w.orders.map(x => [x.id, 'Manitui', '', '', '', '', '', ''])]) };
  w.sheets = sheets;
  const props = { GEMINI_API_KEY: 'SECRET' }, cache = {};
  const ctx = { console: { log: (...a) => (w.log = w.log || []).push(a.join(' ')), warn() {}, error: (...a) => (w.log = w.log || []).push(a.join(' ')) },
    webSS_: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet([])) }), webHeads_: sh => sh.rows[0], webWithLock_: f => f(),
    webErr_: (code, m) => Object.assign(new Error(m), { code }), webProp_: () => 'FOLDER',
    bstSettings_: () => w.settings, bstOn_: (v, d) => v == null ? d : v === true, bstNorm_: s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' '),
    bstBrand_: b => { if (b.key !== 'K') throw Object.assign(new Error('x'), { code: 'BRAND_AUTH' }); return { name: o.brand || 'Manitui', settings: w.settings }; },
    webRoute_: b => { if (b.action === 'brandOrders') return { ok: true, orders: w.orders.map(x => Object.assign({}, x)), companies: ['Flash Express', 'J&T Express', 'SPX', 'อื่น ๆ'] };
      if (w.failOn === b.id) throw Object.assign(new Error('boom'), { code: 'X' });
      w.ships.push(b); const x = w.orders.find(y => y.id === b.id); x.status = 'Shipped'; x.tracking = b.tracking; return { ok: true }; },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    DriveApp: { getFolderById: () => ({ createFile: bl => { const id = 'F' + Object.keys(w.files).length; w.files[id] = bl; return { getId: () => id }; } }), getFileById: id => ({ getBlob: () => ({ getContentType: () => w.files[id].m, getBytes: () => w.files[id].d }) }) },
    UrlFetchApp: { fetch: (u, q) => { w.req = { u, q }; w.calls = (w.calls || 0) + 1; const d = w.ai.shift(); return { getResponseCode: () => w.http, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(d) }] } }] }) }; } },
    Utilities: { sleep() {}, formatDate: () => '20261221', newBlob: (d, m) => ({ d, m }), base64Decode: s => Array.from(Buffer.from(s, 'base64')), base64Encode: d => Buffer.from(d).toString('base64'), DigestAlgorithm: {}, computeDigest: (_, d) => Array.from(crypto.createHash('sha256').update(Buffer.from(d)).digest()).map(x => x > 127 ? x - 256 : x) } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); w.ctx = ctx; ctx.RC.FREE = !!o.free;
  w.call = b => { try { return ctx.webBrandReceiptRoute_(Object.assign({ key: 'K' }, b)); } catch (e) { return { ok: false, code: e.code, error: e.message }; } };
  w.read = (parcels, x = {}, extra = {}) => { w.ai.push(Object.assign({ is_receipt: true, receipt_total: -1, date: '2026-12-21', parcels }, x)); return w.call(Object.assign({ action: 'brandReceiptRead', photo: photo() }, extra)); };
  w.send = items => w.call({ action: 'brandReceiptConfirm', items });
  w.rr = () => sheets['Receipt Reads'].rows;
  return w;
}
let seq = 0; const photo = s => ({ mime: 'image/jpeg', data: Buffer.from(s || 'img' + (++seq)).toString('base64') });
const P = o => Object.assign({ tracking: 'TH0100000001A', other_numbers: [], carrier: 'Flash Express', shipping_paid: 42, other_fees: 0, receiver_name: '', receiver_phone: '', receiver_area: '' }, o);
let pass = 0, fail = 0; const t = (n, c, i) => { if (c) pass++; else { fail++; console.log('FAIL', n, JSON.stringify(i)); } };
// อ่าน + ตรวจเลข
{ const w = world(); let r = w.read([P({ receiver_phone: '081-111-1111' })]); t('phone match', r.ok && r.rows[0].ready && r.rows[0].orderIds[0] === 'MO-0101', r);
  t('key in header only', w.req.q.headers['x-goog-api-key'] === 'SECRET' && !/SECRET/.test(w.req.u + w.req.q.payload)); t('no customer data to AI', !/ใจดี|0811111111|MO-0101/.test(w.req.q.payload));
  t('nothing shipped on read', w.ships.length === 0);
  r = w.read([P({ carrier: 'J&T Express', tracking: '993000000000000008', other_numbers: ['829000000001', 'A1 U02'] })]); t('J&T swaps to 12 digits', r.rows[0].tracking === '829000000001' && !r.rows[0].flags.length, r.rows);
  r = w.read([P({ carrier: '', tracking: '829000000002' })]); t('unknown carrier flagged', r.rows[0].flags.includes('check_tracking') && !r.rows[0].ready, r.rows);
  r = w.read([P({ tracking: '' })]); t('no tracking', r.rows[0].flags.includes('no_tracking') && !r.rows[0].ready);
  r = w.read([P({ shipping_paid: -1 })]); t('no cost', r.rows[0].cost === null && r.rows[0].flags.includes('no_cost'));
  r = w.read([P({ shipping_paid: 118 })]); t('over max', r.rows[0].flags.includes('over_max'));
  r = w.read([P({ shipping_paid: 42, other_fees: 10 })], { receipt_total: 52 }); t('fees excluded, sum ok', r.rows[0].cost === 42 && !r.rows[0].flags.includes('sum_mismatch'), r.rows);
  r = w.read([P({ tracking: 'TH0100000002A' }), P({ tracking: 'TH0100000003A' })], { receipt_total: 90 }); t('2 parcels, sum mismatch', r.rows.length === 2 && r.rows.every(x => x.flags.includes('sum_mismatch')) && r.rows[1].rowId.endsWith('-2'), r.rows);
  r = w.read([], { is_receipt: false }); t('not a receipt', r.ok && !r.usable && w.rr().slice(-1)[0][12] === 'Unusable'); }
// จับคู่
{ const w = world(); let r = w.read([P({ receiver_phone: '+66 82 222 2222' })]).rows[0]; t('same box', r.match === 'same_box' && r.orderIds.length === 2 && !r.ready, r);
  r = w.read([P({ receiver_name: 'คุณซี', receiver_area: 'ขอนแก่น 40000' })]).rows[0]; t('name + zip suggests', r.match === 'suggest' && r.orderIds[0] === 'MO-0104' && !r.ready, r);
  r = w.read([P({ receiver_name: 'ซี', receiver_phone: '083***3333' })]).rows[0]; t('masked phone tail', r.match === 'suggest', r);
  r = w.read([P({ receiver_name: 'ซี' })]).rows[0]; t('name only → choose', r.match === 'choose' && !r.orderIds.length, r);
  r = w.read([P({ receiver_name: 'ดี', receiver_area: 'กรุงเทพมหานคร' })]).rows[0]; t('wrong area → choose', r.match === 'choose', r);
  r = w.read([P({ receiver_phone: '0899999999', receiver_name: 'ซี', receiver_area: '40000' })]).rows[0]; t('other full phone never suggests', r.match === 'choose', r);
  r = w.read([P({ receiver_phone: '0899999999' })], {}, { orderId: 'MO-0101' }).rows[0]; t('wrong phone warning', r.match === 'wrong_phone' && !r.ready, r); }
// ยืนยัน
{ const w = world(), r = w.read([P({ receiver_phone: '0811111111' })]).rows[0], it = { rowId: r.rowId, orderIds: ['MO-0101'], carrier: 'Flash Express', tracking: r.tracking, cost: 42 };
  let c = w.send([it]); t('confirm ships once', c.sent === 1 && w.ships.length === 1 && w.ships[0].cost === 42 && w.ships[0].company === 'Flash Express' && w.ships[0].receipt.data, c);
  t('no hold when unchanged', w.sheets['Brand Payouts'].rows[1][2] === '' && w.rr()[1][17] === ''); c = w.send([it]); t('double tap safe', c.results[0].already && w.ships.length === 1, c);
  w.orders.push({ id: 'MO-0110', status: 'Awaiting Shipment', tracking: '', customer: cust('x', '0855555555', '') });
  const r2 = w.read([P({ receiver_phone: '0855555555' })]).rows[0]; t('used tracking flagged', r2.flags.includes('used_tracking') && !r2.ready, r2);
  c = w.send([{ rowId: r2.rowId, orderIds: ['MO-0110'], carrier: 'Flash Express', tracking: r2.tracking, cost: 42 }]); t('used tracking blocked', c.results[0].code === 'USED_TRACKING' && w.ships.length === 1, c); }
{ const w = world(), r = w.read([P({ receiver_phone: '0822222222', carrier: 'SPX Express', tracking: 'SPXTH00000000102A', shipping_paid: 38 })]).rows[0];
  const c = w.send([{ rowId: r.rowId, orderIds: ['MO-0102', 'MO-0103'], carrier: 'SPX Express', tracking: r.tracking, cost: 38 }]); t('same box cost once', c.sent === 1 && w.ships.map(x => x.cost).join() === '38,0' && w.ships[0].company === 'SPX', [c, w.ships.map(x => [x.cost, x.company])]); }
{ const w = world(), r = w.read([P({ receiver_phone: '0811111111' })]).rows[0], base = { rowId: r.rowId, orderIds: ['MO-0101'], carrier: 'Flash Express', tracking: r.tracking, cost: 60 };
  t('different customers blocked', w.send([Object.assign({}, base, { orderIds: ['MO-0101', 'MO-0104'] })]).results[0].code === 'NOT_SAME_BOX'); t('other brand order blocked', w.send([Object.assign({}, base, { orderIds: ['MO-9999'] })]).results[0].code === 'NOT_YOURS');
  t('dup in batch blocked', w.send([base, base]).code === 'DUPLICATE' && w.ships.length === 0); t('missing tracking blocked', w.send([Object.assign({}, base, { tracking: '' })]).results[0].code === 'BAD_TRACKING');
  w.failOn = 'MO-0101'; t('failure reported', w.send([base]).results[0].ok === false && w.rr()[1][12] === 'Read'); w.failOn = null;
  const c = w.send([base]); t('retry ok + edited cost held', c.results[0].review && w.sheets['Brand Payouts'].rows[1][2] === 'Open' && /42 → 60/.test(w.sheets['Brand Payouts'].rows[1][3]) && w.rr()[1][17] === 'cost', [c, w.rr()[1]]); }
{ const w = world(), r = w.read([P({ receiver_phone: '0822222222' })]).rows[0], it = { rowId: r.rowId, orderIds: ['MO-0102', 'MO-0103'], carrier: 'Flash Express', tracking: r.tracking, cost: 42 };
  w.failOn = 'MO-0103'; w.send([it]); w.failOn = null; const c = w.send([it]); t('partial same-box retry ships only the rest', c.sent === 1 && w.ships.map(x => x.id).join() === 'MO-0102,MO-0103', [c, w.ships.map(x => x.id)]); }
// กรอกเอง
{ const w = world(), it = { orderIds: ['MO-0104'], carrier: 'ไปรษณีย์ไทย', tracking: 'EA123456789TH', cost: 35 }; t('manual needs photo', w.send([it]).results[0].code === 'BAD_PHOTO');
  const ph = photo('hand'); let c = w.send([Object.assign({ photo: ph }, it)]); t('manual ok, held', c.sent === 1 && w.ships[0].company === 'อื่น ๆ' && w.sheets['Brand Payouts'].rows[4][2] === 'Open', c);
  c = w.send([Object.assign({ photo: ph }, it)]); t('manual double tap', c.results[0].already && w.ships.length === 1, c); }
// สิทธิ์ + AI ล่ม
{ t('off by default', world({ settings: { 'Receipt Reader': undefined } }).call({ action: 'brandReceiptRead', photo: photo() }).code === 'RECEIPT_OFF'); t('other brand off', world({ brand: 'Narris' }).call({ action: 'brandReceiptRead', photo: photo() }).code === 'RECEIPT_OFF');
  t('ALL opens', world({ brand: 'Narris', settings: { 'Receipt Reader Brands': 'ALL' } }).read([P()]).ok); t('other actions untouched', world().call({ action: 'brandShip' }) === null);
  const w = world(); w.http = 503; let r = w.read([P()]); t('AI down', r.code === 'AI_DOWN' && w.calls === 2 && w.rr()[1][12] === 'Error', r); w.http = 403; w.calls = 0; r = w.read([P()]); t('bad key no retry', r.code === 'AI_DOWN' && w.calls === 1 && !/SECRET/.test(JSON.stringify(w.log)));
  t('bad mime', w.call({ action: 'brandReceiptRead', photo: { mime: 'image/gif', data: 'x' } }).code === 'BAD_PHOTO'); }
// key ฟรี: ห้ามส่งรูปจริง
{ const w = world({ free: true }); t('free blocks brands', w.call({ action: 'brandReceiptRead', photo: photo() }).code === 'RECEIPT_OFF' && !w.calls); w.ctx.rcTestReal(); t('free blocks real receipts', !w.calls && /ฟรี/.test(w.log.join())); t('ships as free', /FREE: true/.test(SRC));
  const Q = (tr, c, n, x) => P(Object.assign({ tracking: tr, carrier: c, shipping_paid: n }, x)), A = (...p) => ({ is_receipt: !!p.length, receipt_total: -1, date: '', parcels: p });
  const ans = [A(Q('TH0112ABCD345E', 'Flash Express', 42)), A(Q('820000000011', 'J&T Express', 28), Q('820000000022', 'J&T Express', 35), Q('820000000033', 'J&T Express', 49)), A(Q('EA 1234 5678 9 TH', 'ไปรษณีย์ไทย', 57, { other_fees: 22 })), A(Q('SPXTH04567890123A', 'SPX Express', 38)), A(), A(Q('TH0299ZYXW876V', 'Flash', 99))];
  const old = w.ctx.UrlFetchApp.fetch; w.ai = ans; w.ctx.UrlFetchApp.fetch = (u, q) => q ? old(u, q) : { getBlob: () => ({ getBytes: () => [...fs.readFileSync(__dirname + '/receipt-samples/' + u.split('/').pop())] }) };
  w.log = []; w.ctx.rcTestSample(); t('sample scoring', /ถูก 5 จาก 6/.test(w.log.join('\n')) && w.log.filter(x => x[0] === '✗').length === 1, w.log); }
console.log(pass + ' ผ่าน · ' + fail + ' ไม่ผ่าน'); process.exit(fail ? 1 : 0);
