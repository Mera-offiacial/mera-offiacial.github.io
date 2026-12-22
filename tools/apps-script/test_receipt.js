// ทดสอบกดรับของใน LINE · node tools/apps-script/test_receipt.js
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const SRC = fs.readFileSync(path.join(__dirname, 'Web_Receipt.gs'), 'utf8');
let pass = 0, fail = 0;
const t = (n, ok, info) => { if (ok) pass++; else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const DAY = 864e5, T0 = Date.UTC(2026, 11, 22, 5);   // 12:00 เวลาไทย
function world(opt = {}) {
  let now = T0; const tabs = {}, calls = [], confirmed = [];
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const sheet = rows => ({ getLastRow: () => rows.length, getRange: (r, c, nr = 1, nc = 1) => ({
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
    setValues: v => v.forEach((x, i) => { rows[r - 1 + i] = x.slice(); }) }) });
  const orders = { 'MO-1': { uid: 'U1', o: { id: 'MO-1', status: 'Partially Shipped', shippedAt: T0 - 3 * DAY, items: [{ brand: 'Narris', name: 'Tote', qty: 1 }, { brand: 'Komé', name: 'Skirt', qty: 2 }, { brand: 'Ere', name: 'Tee', qty: 1 }],
    shipments: [{ brand: 'Narris', company: 'Flash', tracking: 'TH1' }, { brand: 'Komé', company: 'J&T', tracking: 'TH2' }],
    receipt: [{ brand: 'Narris', state: 'shipped' }, { brand: 'Komé', state: 'shipped' }, { brand: 'Ere', state: 'preparing' }] } } };
  const ctx = { console: { log() {}, warn() {}, error() {} }, Date: D, JSON, Object, String, Number, Array, isFinite, encodeURIComponent, decodeURIComponent, Error,
    webProp_: () => 'TOKEN', webAuth_: () => { throw new Error('AUTH'); },
    webSS_: () => ({ getSheetByName: n => tabs[n] ? sheet(tabs[n]) : null, insertSheet: n => sheet(tabs[n] = []) }),
    webOrders_: () => ({ rows: Object.values(orders).map(x => ({ 'Order ID': x.o.id, 'Status': x.o.status, 'LINE User ID': x.uid, 'Created At': new Date(T0 - 4 * DAY) })) }),
    webRoute_: b => { const who = ctx.webAuth_(b), x = orders[b.id]; if (!x || x.uid !== who.userId) return { ok: false };
      if (b.action === 'confirmReceived') { if (opt.failConfirm) return { ok: false }; confirmed.push([b.id, b.brand]); x.o.receipt.find(r => r.brand === b.brand).state = 'received'; }
      return { ok: true, order: x.o }; },
    bstReply_: (rt, to, m) => calls.push({ path: 'reply', rt, to, m: m[0] }),
    Utilities: { Charset: {}, computeHmacSha256Signature: (v, k) => crypto.createHmac('sha256', k).update(v).digest(), base64EncodeWebSafe: b => b.toString('base64url'),
      formatDate: (d, z, f) => { const x = new Date(+d + 7 * 36e5); return f === 'H' ? String(x.getUTCHours()) : x.getUTCDate() + '/' + (x.getUTCMonth() + 1); } },
    UrlFetchApp: { fetch: (u, o) => { calls.push({ path: 'push', body: JSON.parse(o.payload) }); return { getResponseCode: () => 200 }; } } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const press = (data, uid = 'U1') => ctx.rcpWebhook_({ postData: { contents: JSON.stringify({ events: [{ type: 'postback', replyToken: 'R', source: { userId: uid }, postback: { data } }] }) } });
  return { ctx, calls, confirmed, press, tabs, orders, add: ms => { now += ms; } };
}
{ const w = world(), d = w.ctx.rcpData_('ok', 'MO-1', 'Komé', 'U1');
  t('data ไม่เกิน 300', d.length <= 300);
  t('กดรับ = จบใน webhook', w.press(d) === true);
  t('บันทึกเฉพาะร้านที่กด', JSON.stringify(w.confirmed) === '[["MO-1","Komé"]]', w.confirmed);
  t('ตอบขอบคุณ + เหลือ 2 ร้าน + ถึง 25/12', w.calls.length === 1 && /ขอบคุณ/.test(w.calls[0].m.text) && /เหลืออีก 2/.test(w.calls[0].m.text) && /25\/12/.test(w.calls[0].m.text), w.calls);
  w.press(d); t('กดซ้ำไม่บันทึกซ้ำ', w.confirmed.length === 1 && /ไว้แล้ว/.test(w.calls[1].m.text));
  let threw = false; try { w.ctx.webAuth_({}); } catch (e) { threw = true; } t('คืน webAuth_ เดิม', threw); }
{ const w = world(), d = w.ctx.rcpData_('ok', 'MO-1', 'Narris', 'U1');
  w.press(d, 'U2'); w.press(d.replace('Narris', 'Kom%C3%A9')); w.press('rcp|ok|MO-1|Narris|bad');
  t('คนอื่น / แก้ข้อมูล / ลายเซ็นปลอม = ไม่ทำอะไร', !w.confirmed.length && !w.calls.length);
  w.press(w.ctx.rcpData_('ok', 'MO-1', 'Ere', 'U1')); t('ยังไม่ส่ง = กดรับไม่ได้', !w.confirmed.length && /ยังกดรับไม่ได้/.test(w.calls[0].m.text)); }
{ const w = world({ failConfirm: true }); w.press(w.ctx.rcpData_('ok', 'MO-1', 'Narris', 'U1')); t('บันทึกไม่ผ่าน = บอกลูกค้า', /ไม่สำเร็จ/.test(w.calls[0].m.text)); }
{ const w = world();
  t('ข้อความทั่วไปปล่อยให้ระบบเดิม', w.ctx.rcpWebhook_({ postData: { contents: JSON.stringify({ events: [{ type: 'message' }] }) } }) === false);
  t('คำสั่งจากเว็บปล่อยให้ระบบเดิม', w.ctx.rcpWebhook_({ postData: { contents: '{"action":"quoteCart"}' } }) === false && w.ctx.rcpWebhook_({}) === false); }
{ const w = world(); w.ctx.rcpTick();
  t('ถาม 2 ร้านใน 1 ข้อความ', w.calls.length === 1 && w.calls[0].body.to === 'U1' && w.calls[0].body.messages[0].contents.type === 'carousel' && w.calls[0].body.messages[0].contents.contents.length === 2, w.calls);
  w.ctx.rcpTick(); t('ชั่วโมงถัดไปไม่ถามซ้ำ', w.calls.length === 1);
  w.press(w.ctx.rcpData_('ok', 'MO-1', 'Narris', 'U1')); w.calls.length = 0;
  w.add(2 * DAY); w.ctx.rcpTick(); t('ถามซ้ำเฉพาะร้านที่ยังไม่รับ', w.calls.length === 1 && w.calls[0].body.messages[0].contents.type === 'bubble' && /Komé/.test(w.calls[0].body.messages[0].altText));
  w.calls.length = 0; w.add(3 * DAY); w.ctx.rcpTick(); t('ไม่เกิน 2 ครั้ง', w.calls.length === 0); }
{ const w = world(); w.ctx.rcpTick(); w.calls.length = 0; w.press(w.ctx.rcpData_('wait', 'MO-1', 'Narris', 'U1'));
  t('ยังไม่ได้รับ = ตอบเลขพัสดุ', /TH1/.test(w.calls[0].m.text) && !w.confirmed.length);
  w.add(9 * 36e5); w.calls.length = 0; w.ctx.rcpTick(); t('นอกเวลาไม่ส่ง', w.calls.length === 0); }
console.log(pass + ' ผ่าน / ' + fail + ' ไม่ผ่าน'); process.exit(fail ? 1 : 0);
