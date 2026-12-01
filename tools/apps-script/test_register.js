// ทดสอบ #register ในกลุ่ม LINE → ตอบลิงก์หน้าแบรนด์ (bstRegisterInGroup_ ใน Web_BrandStock.gs)
// node tools/apps-script/test_register.js tools/apps-script/Web_BrandStock.gs
const fs = require('fs'), vm = require('vm');
const SRC = fs.readFileSync(process.argv[2], 'utf8');
let pass = 0, fail = 0;
const t = (n, ok, info) => { if (ok) pass++; else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
function world(opts = {}) {
  const BM = [['Brand Name', 'LINE Group ID', 'Active', 'Dashboard Sheet', 'Notes', 'Logo URL', 'Portal Key'],
    ['Narris', 'Cnarris', 'TRUE', '', '', '', 'narriskey0000000000000000000000a'],
    ['Lama.clubb', '', 'TRUE', '', '', '', ''],
    ['Oldbrand', '', 'FALSE', '', '', '', '']];
  const rows = BM.map(r => r.slice());
  const sh = { getLastRow: () => rows.length, getRange: (r, c, nr = 1, nc = 1) => { const R = {
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (rows[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })),
    setValue: v => { rows[r - 1][c - 1] = v; return R; }, setFontWeight: () => R }; return R; },
    appendRow: a => { rows.push(a.slice()); } };
  const calls = [], registered = [];
  let uuid = 0;
  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => process.env.DBG && console.error(...a) },
    webSS_: () => ({ getSheetByName: n => n === 'Brand Master' ? sh : null }),
    webHeads_: () => rows[0].map(String), webProp_: (k, d) => ({ ADMIN_GROUP_ID: 'Cadmin', LINE_CHANNEL_ACCESS_TOKEN: 'T' })[k] || d,
    webErr_: (c, m) => new Error(m),
    registerBrandGroup_: (n, g) => registered.push([n, g]),
    Utilities: { getUuid: () => 'aaaaaaaa-bbbb-cccc-dddd-' + String(++uuid).padStart(12, '0'), formatDate: () => '' },
    UrlFetchApp: { fetch: (u, o) => { calls.push({ path: u.split('/').pop(), body: JSON.parse(o.payload) }); return { getResponseCode: () => (opts.replyFails && /reply$/.test(u) ? 400 : 200), getContentText: () => '' }; } },
    Date, JSON, Math, Number, String, Array, Object, isFinite,
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  if (opts.noPortalFn !== true) ctx.webBrandPortalUrl_ = k => 'https://meraofficial.co/brand.html#k=' + k;
  const ev = (gid, rt) => ({ type: 'message', replyToken: rt || 'R1', source: { type: 'group', groupId: gid }, message: { type: 'text' } });
  return { ctx, rows, calls, registered, ev, reg: (gid, name) => ctx.bstRegisterInGroup_(ev(gid), name) };
}
const cardUrl = c => c.body.messages[0].contents.footer.contents[0].action.uri;
const cardText = c => JSON.stringify(c.body.messages[0]);
// 1) แบรนด์เดิม พิมพ์ในกลุ่มของตัวเอง → ตอบลิงก์ (reply) + แจ้งแอดมิน
{ const w = world(); w.reg('Cnarris', 'narris');
  const rep = w.calls.find(c => c.path === 'reply');
  t('own group reply card', rep && rep.body.replyToken === 'R1' && cardUrl(rep) === 'https://meraofficial.co/brand.html#k=narriskey0000000000000000000000a', w.calls);
  t('card says registered', /Narris ลงทะเบียนสำเร็จ/.test(cardText(rep)) && /ดูออเดอร์/.test(cardText(rep)) && /สมัครแคมเปญ/.test(cardText(rep)) && /#FFFBED/.test(cardText(rep)) && !/นะคะ|#register Narris ใน/.test(cardText(rep)));
  t('legacy register called with sheet name', w.registered.length === 1 && w.registered[0][0] === 'Narris' && w.registered[0][1] === 'Cnarris');
  t('admin notified', w.calls.some(c => c.path === 'push' && c.body.to === 'Cadmin' && /Narris/.test(c.body.messages[0].text)));
  t('key unchanged', w.rows[1][6] === 'narriskey0000000000000000000000a');
}
// 2) แบรนด์ใหม่ ไม่มีกลุ่ม ไม่มี key → ใส่ Group ID + สร้าง key + ตอบลิงก์
{ const w = world(); w.reg('Clama', '  Lama.Clubb ');
  t('group id filled', w.rows[2][1] === 'Clama', w.rows[2]);
  t('key created 32', /^[a-f0-9]{32}$/.test(w.rows[2][6]), w.rows[2][6]);
  const rep = w.calls.find(c => c.path === 'reply');
  t('reply link uses new key', rep && cardUrl(rep).endsWith('#k=' + w.rows[2][6]));
  // พิมพ์ซ้ำ → ลิงก์เดิม
  const k = w.rows[2][6]; w.calls.length = 0; w.reg('Clama', 'Lama.clubb');
  t('repeat same key', w.rows[2][6] === k && cardUrl(w.calls.find(c => c.path === 'reply')).endsWith(k));
}
// 3) พิมพ์ชื่อแบรนด์ที่ผูกกับกลุ่มอื่น → ไม่ส่งลิงก์ ไม่เปลี่ยนกลุ่ม แจ้งแอดมิน
{ const w = world(); w.reg('Cother', 'Narris');
  t('conflict: no link anywhere', !w.calls.some(c => /narriskey/.test(JSON.stringify(c.body))), w.calls);
  t('conflict: group kept', w.rows[1][1] === 'Cnarris');
  t('conflict: legacy not called', w.registered.length === 0);
  t('conflict: tells group', /กลุ่มอื่น/.test(JSON.stringify(w.calls.find(c => c.path === 'reply').body)));
  t('conflict: admin alert', w.calls.some(c => c.path === 'push' && c.body.to === 'Cadmin' && /Cother/.test(c.body.messages[0].text)));
}
// 4) แบรนด์ใหม่ (ไม่มีใน Brand Master) → สร้างแถวให้เอง + ตอบลิงก์ + แจ้งแอดมิน 🆕
{ const w = world(); w.reg('Cnew', 'Caseharden');
  const nr = w.rows[w.rows.length - 1];
  t('new brand row created', w.rows.length === 5 && nr[0] === 'Caseharden' && nr[1] === 'Cnew' && nr[2] === 'TRUE' && /^[a-f0-9]{32}$/.test(nr[6]), nr);
  const rep = w.calls.find(c => c.path === 'reply');
  t('new brand: card + link', rep && /Caseharden ลงทะเบียนสำเร็จ/.test(cardText(rep)) && cardUrl(rep).endsWith('#k=' + nr[6]));
  t('new brand: admin 🆕', w.calls.some(c => c.path === 'push' && c.body.to === 'Cadmin' && /🆕 แบรนด์ใหม่: Caseharden/.test(c.body.messages[0].text)));
  t('new brand: legacy register', w.registered.length === 1 && w.registered[0][0] === 'Caseharden');
  // พิมพ์ซ้ำ → ไม่สร้างแถวซ้ำ ลิงก์เดิม
  w.calls.length = 0; w.reg('Cnew', 'caseharden');
  t('new brand repeat: no duplicate', w.rows.length === 5 && cardUrl(w.calls.find(c => c.path === 'reply')).endsWith(nr[6]));
  // พิมพ์ชื่อผิดในกลุ่มเดิม → ไม่สร้างแบรนด์ใหม่
  w.calls.length = 0; w.reg('Cnew', 'Casehardn');
  t('typo in owned group: no new row', w.rows.length === 5 && /ลงทะเบียนเป็นแบรนด์ Caseharden อยู่แล้ว/.test(w.calls.find(c => c.path === 'reply').body.messages[0].text));
  t('typo: admin alert, no link', w.calls.some(c => c.path === 'push' && c.body.to === 'Cadmin') && !w.calls.some(c => /brand\.html/.test(JSON.stringify(c.body))));
}
// 4b) Active FALSE → ไม่ส่งลิงก์ ไม่สร้างใหม่
{ const w2 = world(); w2.reg('Cold', 'Oldbrand');
  t('inactive: no key, no link, no new row', w2.rows[3][6] === '' && w2.rows.length === 4 && !w2.calls.some(c => /brand\.html/.test(JSON.stringify(c.body))));
  t('inactive: tells group + admin', /ปิดใช้งาน/.test(w2.calls.find(c => c.path === 'reply').body.messages[0].text) && w2.calls.some(c => c.path === 'push' && c.body.to === 'Cadmin'));
}
// 4c) กลุ่มของ Narris พิมพ์ชื่อแบรนด์อื่นที่ยังไม่มีกลุ่ม → ไม่ผูก
{ const w = world(); w.reg('Cnarris', 'Lama.clubb');
  t('owned group blocks other brand', w.rows[2][1] === '' && w.rows[2][6] === '' && w.registered.length === 0);
}
// 4d) กลุ่มแอดมิน + แบรนด์ที่ยังไม่มี → ไม่สร้าง
{ const w = world(); w.reg('Cadmin', 'Ghost');
  t('admin unknown: no row', w.rows.length === 4 && /ยังไม่มีแบรนด์ "Ghost"/.test(w.calls.find(c => c.path === 'reply').body.messages[0].text));
}
// 5) กลุ่มแอดมิน → ตอบลิงก์ให้ทีม ไม่ผูกกลุ่ม
{ const w = world(); w.reg('Cadmin', 'Lama.clubb');
  t('admin: not bound', w.rows[2][1] === '' && w.registered.length === 0, w.rows[2]);
  const rep = w.calls.find(c => c.path === 'reply');
  t('admin: team card with link', rep && /ส่งต่อให้เฉพาะแบรนด์ Lama.clubb/.test(cardText(rep)) && /#k=[a-f0-9]{32}/.test(cardUrl(rep)));
  t('admin: no self alert', w.calls.filter(c => c.path === 'push').length === 0);
}
// 6) ไม่มีชื่อ
{ const w = world(); w.reg('Cnarris', '');
  t('empty name hint', /#register Narris/.test(JSON.stringify(w.calls[0].body)) && w.registered.length === 0);
}
// 7) reply ล้มเหลว (token หมดอายุ) → push เข้ากลุ่มแทน
{ const w = world({ replyFails: true }); w.reg('Cnarris', 'Narris');
  t('fallback push to group', w.calls.some(c => c.path === 'push' && c.body.to === 'Cnarris' && /narriskey/.test(JSON.stringify(c.body))));
}
// 8) ไม่มี webBrandPortalUrl_ → ใช้ลิงก์มาตรฐาน
{ const w = world({ noPortalFn: true }); w.reg('Cnarris', 'Narris');
  t('fallback url', cardUrl(w.calls.find(c => c.path === 'reply')) === 'https://meraofficial.co/brand.html#k=narriskey0000000000000000000000a');
}
console.log('register tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
