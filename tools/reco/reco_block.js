/* =====================================================================
 * Mera Reco (ธ.ค. 2026): เรียงสินค้าตามความชอบของลูกค้า + ป้ายแท็ก (โอกาสใช้งาน / ทรง / สไตล์)
 *  ข้อมูลความชอบ 3 ทาง
 *   1) RECO.prof  จากหลังบ้าน (action 'reco', ต้องล็อกอิน LINE): หมวด/งบ/ไซซ์ที่ตอบใน LINE OA + สินค้าที่เคยดู/กดซื้อ/จอง/ซื้อ/ตอบดีล
 *   2) TASTE      ในเครื่องลูกค้า (localStorage 'mera-taste'): สินค้าที่ดู / ใส่ตะกร้า / กดหัวใจ / ป้ายที่กด · ใช้ได้แม้ยังไม่สมัคร
 *   3) RECO.pub   สาธารณะ (action 'recoPublic'): สินค้ายอดนิยม (ไม่นับทีมงาน) + ป้ายจากแท็บ Product Details
 *  ไม่มีข้อมูลเลย → เรียงแบบเดิม (rankList เดิม: ใหม่ก่อน → ลำดับชีต → หมดท้ายสุด)
 * ===================================================================== */
const RECO = { prof: null, pub: null, ver: 0, aff: null, affVer: -1 };
const TASTE_KEY = 'mera-taste', RECO_PUB_KEY = 'mera-reco-pub', RECO_ME_KEY = 'mera-reco-me';
let TASTE = (() => { try { return JSON.parse(localStorage.getItem(TASTE_KEY) || '{}') || {}; } catch (_) { return {}; } })();
try { const c = JSON.parse(localStorage.getItem(RECO_PUB_KEY) || 'null'); if (c && c.popular) RECO.pub = c; } catch (_) {}
try { const c = JSON.parse(localStorage.getItem(RECO_ME_KEY) || 'null'); if (c && c.prof) RECO.prof = c.prof, RECO.profSub = c.sub; } catch (_) {}

const recoDecay = (w, t) => t ? w * Math.pow(0.5, Math.max(0, Date.now() - t) / (30 * 864e5)) : w;
function tasteSave() { RECO.ver++; if (RECO.sim) return; try { localStorage.setItem(TASTE_KEY, JSON.stringify(TASTE)); } catch (_) {} }
// สินค้าที่ลูกค้าสนใจในเครื่องนี้: ดู +1 · หัวใจ +2 · ใส่ตะกร้า/ซื้อ +3
function tasteAdd(id, w) {
  if (!id || !PRODUCTS.some(p => p.id === id)) return;
  const t = (TASTE.p = TASTE.p || {}), o = t[id] || [0, 0];
  t[id] = [Math.round((recoDecay(o[0], o[1]) + w) * 100) / 100, Date.now()];
  const ks = Object.keys(t);
  if (ks.length > 80) ks.sort((a, b) => t[a][1] - t[b][1]).slice(0, ks.length - 80).forEach(k => delete t[k]);
  tasteSave();
}
// ป้ายที่ลูกค้ากด (เช่น ใส่ทำงาน) +2
function tasteTag(tag) { const t = (TASTE.g = TASTE.g || {}), o = t[tag] || [0, 0]; t[tag] = [Math.round((recoDecay(o[0], o[1]) + 2) * 100) / 100, Date.now()]; tasteSave(); }

/* ---------- ป้ายแท็กของสินค้า ---------- */
const OTAG = {
  'occ:work': ['ใส่ทำงาน', 'Work'], 'occ:trip': ['ใส่เที่ยว', 'Going out'], 'occ:daily': ['ใส่ทุกวัน', 'Everyday'], 'occ:event': ['ออกงาน', 'Events'],
  'fit:free': ['Free size', 'Free size'], 'fit:over': ['Oversize', 'Oversize'], 'fit:plus': ['Plus size', 'Plus size'], 'fit:petite': ['ตัวเล็ก', 'Petite'],
};
const OCC_ORDER = ['occ:work', 'occ:trip', 'occ:daily', 'occ:event'];
const occOf = s => /ออกงาน/.test(s) ? 'occ:event' : /ทำงาน|work/i.test(s) ? 'occ:work' : /เที่ยว|travel|going out/i.test(s) ? 'occ:trip' : /ทุกวัน|everyday|daily/i.test(s) ? 'occ:daily' : '';
const fitOf = s => /plus/i.test(s) ? 'fit:plus' : /petite|ตัวเล็ก/i.test(s) ? 'fit:petite' : /oversize|โอเวอร์ไซ/i.test(s) ? 'fit:over' : /free\s*size|ฟรีไซ/i.test(s) ? 'fit:free' : '';
const tagLabel = t => t.indexOf('sty:') === 0 ? t.slice(4) : (OTAG[t] ? L(OTAG[t][0], OTAG[t][1]) : t);
const TAGC = {};
function ptags(p) {
  const ck = p.id + '|' + RECO.ver + '|' + (S.pinfo === TAGC._src ? 1 : 0);
  if (TAGC._src !== S.pinfo) { for (const k in TAGC) if (k !== '_src') delete TAGC[k]; TAGC._src = S.pinfo; }
  if (TAGC[p.id] && TAGC[p.id].ck === ck) return TAGC[p.id].v;
  const info = pdata(p), pub = (RECO.pub && RECO.pub.tags && RECO.pub.tags[p.key]) || {};
  const occ = new Set(), fit = new Set(), sty = new Set();
  const noteOcc = (String(info.note || '').match(/^โอกาสใช้งาน:\s*(.+)$/m) || [])[1];
  [info.occasion, noteOcc].concat(pub.occ || []).forEach(v => String(v || '').split(/\s*[,\n]\s*/).forEach(s => { const o = occOf(s); if (o) occ.add(o); }));
  if (p.cat === 'สูท') occ.add('occ:work');
  (pub.fit || []).concat(info.fit ? [info.fit] : []).forEach(s => { const f = fitOf(String(s)); if (f) fit.add(f); });
  const sizes = uniq(p.v.map(x => x[1]).filter(Boolean));
  if (sizes.length && sizes.every(z => /free/i.test(z))) fit.add('fit:free');
  const txt = [p.name, info.size, info.description, info.detail].join(' ');
  if (/oversize|โอเวอร์ไซ/i.test(txt)) fit.add('fit:over');
  if (isPlus(p)) fit.add('fit:plus');
  (pub.style || []).forEach(s => sty.add('sty:' + s));
  const v = { occ: OCC_ORDER.filter(t => occ.has(t)), fit: [...fit], sty: [...sty] };
  v.all = v.occ.concat(v.fit, v.sty);
  TAGC[p.id] = { ck, v };
  return v;
}
const hasTag = (p, t) => ptags(p).all.indexOf(t) >= 0;
// สินค้า Plus size: แบรนด์ Plus size ทั้งแบรนด์ (ยืนยันแล้ว 11 ธ.ค. 2026: Sonthaya, Chertada) = ทุกสินค้า
// แบรนด์อื่น: ทีมตั้งในคอลัมน์ Size Group (Product Details) = Plus size / ไซซ์ทั่วไป · ไม่ได้ตั้ง = ดูคำว่า plus size
const PLUS_BRANDS = /sonthaya|chertada|plus\s*size/i;
function isPlus(p) {
  if (PLUS_BRANDS.test(brandById(p.brand).name + ' ' + p.key)) return true;
  const f = ((RECO.pub && RECO.pub.tags && RECO.pub.tags[p.key]) || {}).fit || [];
  if (f.some(x => /plus/i.test(x))) return true;
  if (f.some(x => /ทั่วไป|petite|ตัวเล็ก|regular/i.test(x))) return false;
  const info = pdata(p);
  return PLUS_BRANDS.test(brandById(p.brand).name + ' ' + p.key) || /plus\s*size|plussize/i.test([p.name, info.size, info.description].join(' '));
}
// ป้ายเล็กบนการ์ดสินค้า (ไม่เกิน 2)
function cardTags(p) {
  const t = ptags(p), pick = t.occ.slice(0, 2).concat(t.fit).slice(0, 2);
  return pick.length ? '<span class="otags">' + pick.map(x => '<i>' + esc(tagLabel(x)) + '</i>').join('') + '</span>' : '';
}
// แถวป้ายในหน้าสินค้า (กดแล้วไปดูสินค้าที่มีป้ายเดียวกัน)
function productTags(p) {
  const t = ptags(p); if (!t.all.length) return '';
  const grp = (lbl, arr) => arr.length ? '<span class="otl">' + lbl + '</span>' + arr.map(x => '<button class="otag" data-a="otag" data-v="' + esc(x) + '">' + esc(tagLabel(x)) + '</button>').join('') : '';
  return '<div class="otagrow">' + grp(L('เหมาะกับ', 'Good for'), t.occ) + grp(L('ทรง', 'Fit'), t.fit) + grp(L('สไตล์', 'Style'), t.sty) + '</div>';
}
// แถบเลือกป้ายเหนือ "สินค้าทั้งหมด"
function tagBar(list) {
  const cnt = {}; list.forEach(p => ptags(p).occ.concat(ptags(p).fit.filter(f => f !== 'fit:free')).forEach(t => { cnt[t] = (cnt[t] || 0) + 1; }));
  const ts = OCC_ORDER.concat(['fit:over', 'fit:plus', 'fit:petite']).filter(t => cnt[t]);
  if (!ts.length && !S.tag) return '';
  return '<div class="otagbar hscroll" data-k="otags">' + (S.tag && ts.indexOf(S.tag) < 0 ? '<button class="otag on" data-a="otag" data-v="' + esc(S.tag) + '">' + esc(tagLabel(S.tag)) + ' ✕</button>' : '') +
    ts.map(t => '<button class="otag' + (S.tag === t ? ' on' : '') + '" data-a="otag" data-v="' + esc(t) + '">' + esc(tagLabel(t)) + (S.tag === t ? ' ✕' : '') + '</button>').join('') + '</div>';
}

/* ---------- ทำความสะอาดข้อความจากแบรนด์ (ลูกค้าไม่ต้องเห็น) ---------- */
// ลบ: ราคาที่แบรนด์พิมพ์เอง · @ไลน์/IG ของแบรนด์ · ช่องทางร้านอื่น · แฮชแท็ก · "สอบถาม…"
function cleanTxt(s) {
  if (!s) return '';
  return String(s).split('\n').map(line => {
    let x = line;
    if (/^\s*(price|ราคา)\s*[:：]/i.test(x)) return null;
    if (/(shopee|lazada|tiktok|line\s*shop|inbox|ทักแชท|สอบถาม)/i.test(x)) return null;
    if (/(^|\s)@[\w.]{3,}/.test(x)) return null;
    x = x.replace(/\(?\s*\d[\d,]*\s*(thb|bth|baht)\s*\)?/ig, '').replace(/(^|\s)#[^\s#]+/g, ' ').replace(/[🛒]/g, '');
    x = x.replace(/\s*:{2,}\s*$/, '').replace(/[ \t]+$/, '');
    if (line.trim() && !x.replace(/[\s:·|\-–—]/g, '')) return null;
    return x;
  }).filter(v => v !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
// หมายเหตุ: ซ่อนข้อมูลภายใน (พัสดุ / ที่มาสินค้า / ลิงก์ช่องทางอื่น / ประเภท) · โอกาสใช้งานไปเป็นป้ายแทน
// ยกเว้น "มีตำหนิ" ต้องบอกลูกค้าเสมอ
function cleanNote(s) {
  if (!s) return '';
  const out = String(s).split('\n').map(line => {
    const m = /^\s*(พัสดุ|ที่มาสินค้า|ลิงก์ช่องทางอื่น|โอกาสใช้งาน|ประเภท)\s*:\s*(.*)$/.exec(line);
    if (!m) return line;
    if (m[1] === 'ที่มาสินค้า' && /ตำหนิ/.test(m[2])) return L('สภาพสินค้า: ', 'Condition: ') + m[2].split(/\s*,\s*/).filter(x => /ตำหนิ/.test(x)).join(', ');
    return null;
  }).filter(v => v !== null);
  const seen = {};
  return cleanTxt(out.filter(l => { const k = l.trim(); if (!k || !/^[*!\s]*[ก-๙A-Za-z]/.test(k) || k.indexOf(':') >= 0) return true; if (seen[k]) return false; seen[k] = 1; return true; }).join('\n'));
}
// แยกข้อความไซซ์ของแบรนด์: บรรทัดสัดส่วนนางแบบ → กล่อง "นางแบบ" · บรรทัดโฆษณา/ซ้ำซ้อน → ตัดทิ้ง · ที่เหลือ → ตารางไซซ์
function splitSize(text) {
  const lines = [], model = [];
  let inModel = false;
  String(text || '').split(/\n+/).map(s => s.trim()).filter(Boolean).forEach(l => {
    if (/^model\b|สัดส่วนนางแบบ|นางแบบ/i.test(l)) { inModel = true; const x = l.replace(/^model\s*:*\s*|สัดส่วนนางแบบ\s*:*\s*/i, '').trim().replace(/\.$/, '')
      .replace(/^(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)$/, L('อก $1 · เอว $2 · สะโพก $3', 'Bust $1 · Waist $2 · Hip $3')).replace(/^bust\s*/i, L('อก ', 'Bust '));
      if (x) model.push(x); return; }
    if (inModel && /^(อก|เอว|สะโพก|ส่วนสูง|สูง|ใส่ไซ|size\s*:)/i.test(l)) { model.push(l.replace(/^size\s*:+\s*/i, L('ใส่ ', 'Wears '))); return; }
    inModel = false;
    if (/^size\s*:*\s*$|^size\s*:{2,}|^colou?rs?\s*:|^drop\s*\d+|^(top|bottom)\s*:/i.test(l)) return;
    lines.push(l);
  });
  return { lines, model };
}
const IC_LINEG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#06C755"/><path d="M12 5.6c-4 0-7.1 2.5-7.1 5.6 0 2.8 2.5 5.1 5.8 5.5l-.5 2.1 2.8-2c3.4-.3 6-2.7 6-5.6 0-3.1-3.1-5.6-7-5.6z" fill="#fff"/></svg>';
function sizeFoot(p) {
  const info = pdata(p), m = splitSize(cleanTxt(info.size || '')).model;
  return (m.length ? '<div class="sznote"><b>' + L('นางแบบ', 'Model') + '</b><br>' + m.map(esc).join('<br>') + '</div>' : '') + askSizeLink(p);
}
function askSizeHref(p) {
  const b = brandById(p.brand);
  return 'https://line.me/R/oaMessage/' + encodeURIComponent(LINE_ID) + '/?' + encodeURIComponent('สอบถามไซซ์\n' + b.name + ' – ' + p.name);
}
const askSizeLink = p => '<a class="asksz" href="' + esc(askSizeHref(p)) + '" target="_blank" rel="noopener">' + IC_LINEG + L('ไม่แน่ใจไซซ์? ถามทีม Mera ทาง LINE', 'Not sure? Ask Mera on LINE') + '</a>';

// สินค้ามีตำหนิ (เช่น ตะกร้า DEFECT) → ไม่โชว์ป้าย "ไม่มีตำหนิ"
const isDefect = p => { const i = pdata(p); return /defect|ตำหนิ/i.test([p.name, i.note, i.size, i.source].join(' ')); };

/* ---------- สินค้าหมด = เก็บออกจากรายการ (ยังเปิดจากลิงก์ตรง / รายการโปรดได้) ---------- */
const shown = p => totalStock(p) > 0 || COMING.has(p.id) || !!DEALS[p.id];

/* ---------- ตารางไซซ์ที่แบรนด์ใส่ไว้ในรูป ----------
 * SIZE_TEXT: ตารางที่ทีมพิมพ์ตามรูปของแบรนด์ (ใช้เมื่อแบรนด์ไม่ได้กรอกเป็นตัวอักษร) · ย้ายไปกรอกในคอลัมน์ Size Chart ของ Product Details ได้
 * SIZE_IMG: รูปที่เป็นตารางไซซ์ (ลำดับรูป เริ่ม 1) · ทีมตั้งได้ในคอลัมน์ Size Chart Image ของ Product Details */
const SIZE_TEXT = [
  [/ere\.?rouge/i, /benjy/i, 'L - อก 46" ยาว 24" ยาวแขน 7.9"\nXL - อก 50" ยาว 26" ยาวแขน 9.4"'],
];
const SIZE_IMG = [[/ere\.?rouge/i, /benjy/i, 8]];
const pickBy = (arr, p) => { const b = brandById(p.brand).name + ' ' + p.key; const x = arr.find(r => r[0].test(b) && r[1].test(p.name)); return x ? x[2] : null; };
function sizeImgOf(p) {
  const t = (RECO.pub && RECO.pub.tags && RECO.pub.tags[p.key]) || {};
  const n = parseInt(t.szimg, 10) || pickBy(SIZE_IMG, p) || 0;
  return n > 0 ? n : 0;
}
// ข้อความไซซ์สำรอง: ทีมพิมพ์ตามรูป → หรือบรรทัดสัดส่วนในคำบรรยายสินค้า (เช่น "Size : อก 40-52 ความยาว 11")
function sizeTextFallback(p, info) {
  const t = pickBy(SIZE_TEXT, p); if (t) return t;
  const d = cleanTxt([info.description, info.detail].filter(Boolean).join('\n'));
  const ls = d.split('\n').filter(l => /(อก|เอว|สะโพก|chest|bust|waist)\s*:?\s*\d/i.test(l) && !/นางแบบ|model/i.test(l));
  return ls.join('\n');
}
const sizeImgBtn = p => { const n = sizeImgOf(p); return n ? '<button class="link2" data-a="szimg" data-id="' + esc(p.id) + '" data-v="' + n + '">' + L('ดูตารางไซซ์ในรูปของแบรนด์ (รูปที่ ' + n + ')', 'See the brand\'s size chart photo (#' + n + ')') + '</button><br>' : ''; };

/* ---------- คะแนนความชอบ ---------- */
const recoCat = p => (p.cat === 'สูท' || /ว่ายน้ำ|swim/i.test(p.name)) ? 'เสื้อ' : p.cat;
function recoFind(brand, name) {
  const nn = norm(name), c = PRODUCTS.filter(p => norm(p.name) === nn);
  if (c.length <= 1) return c[0] || null;
  const bid = brandIdOf(brand), nb = norm(brand);
  return c.find(p => p.brand === bid) || c.find(p => norm(brandById(p.brand).name) === nb) || c[0];
}
const BUDGET = { '<300': [0, 299], '300-500': [300, 500], '301-500': [300, 500], '501-700': [501, 700], '701+': [701, 1e9] };
const budgetOf = s => BUDGET[String(s || '').replace(/[–—\s]/g, '-').replace(/-+/g, '-')] || null;
function recoAff() {
  // คำนวณใหม่เมื่อข้อมูลความชอบเปลี่ยน หรือรายการสินค้าเพิ่งโหลด/อัปเดต (กันลำดับค้างแบบ "ของใหม่ก่อน")
  const stamp = RECO.ver + '|' + PRODUCTS.length + '|' + (PRODUCTS[0] && PRODUCTS[0].id) + '|' + (PRODUCTS.length && PRODUCTS[PRODUCTS.length - 1].id) + '|' + Object.keys(S.pinfo || {}).length;
  if (RECO.aff && RECO.affVer === stamp) return RECO.aff;
  const A2 = { prod: {}, brand: {}, cat: {}, tag: {}, bought: {}, pop: {}, prefs: null, n: 0 };
  const hit = (p, w) => {
    if (!p) return;
    A2.n++;
    A2.prod[p.id] = (A2.prod[p.id] || 0) + w;
    A2.brand[p.brand] = (A2.brand[p.brand] || 0) + w;
    const c = recoCat(p); A2.cat[c] = (A2.cat[c] || 0) + w;
    ptags(p).all.forEach(t => { A2.tag[t] = (A2.tag[t] || 0) + w * 0.5; });
  };
  const pr = RECO.prof;
  if (pr) {
    (pr.items || []).forEach(x => hit(recoFind(x[0], x[1]), +x[2] || 0));
    (pr.bought || []).forEach(x => { const p = recoFind(x[0], x[1]); if (p) A2.bought[p.id] = 1; });
    const pf = pr.prefs || {};
    if ((pf.categories || []).length || pf.budget || pf.size || (pf.styles || []).length || (pf.occasions || []).length || pf.fit) A2.prefs = pf;
    A2.prefCats = (pf.categories || []).map(normCat);
  }
  const tp = TASTE.p || {}; Object.keys(tp).forEach(id => hit(PRODUCTS.find(p => p.id === id), recoDecay(tp[id][0], tp[id][1])));
  const tg = TASTE.g || {}; Object.keys(tg).forEach(t => { A2.tag[t] = (A2.tag[t] || 0) + recoDecay(tg[t][0], tg[t][1]); A2.n++; });
  const pop = (RECO.pub && RECO.pub.popular) || [];
  pop.forEach((x, i) => { const p = recoFind(x[0], x[1]); if (p && A2.pop[p.id] == null) A2.pop[p.id] = 1 - i / Math.max(pop.length, 1); });
  RECO.aff = A2; RECO.affVer = stamp;
  return A2;
}
const clampN = (x, lo, hi) => Math.max(lo, Math.min(hi, x || 0));
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
const sizeNorm = z => { const s = String(z || '').toUpperCase().replace(/\s+/g, ''); return s === 'XXL' ? '2XL' : s === 'XXXL' ? '3XL' : s; };
// ลูกค้าเคยดู/ซื้อสินค้า Plus size → ถือว่าสนใจ ไม่ดันลง
const plusLover = A2 => (A2.tag['fit:plus'] || 0) >= 2;
function sizeFit(p, want, A2) {
  if (!want) return 0;
  if (isPlus(p)) {
    const w = sizeNorm(want);
    if (w === '2XL+') return 4;
    if (w === 'XL') return 1;
    return A2 && plusLover(A2) ? 0 : -6;   // ลูกค้าไซซ์ XS–L: สินค้า Plus size ลงไปท้าย ๆ (ยังเห็นได้ ไม่ซ่อน)
  }
  const vs = p.v.filter(x => x[1] && stockOf(x[2]) > 0).map(x => sizeNorm(x[1]));
  if (!vs.length) return p.v.some(x => x[1]) ? 0 : 0;   // กระเป๋า / ไม่มีไซซ์
  if (vs.every(z => /FREE/.test(z))) return 1.5;
  const w = sizeNorm(want);
  if (w === '2XL+') return vs.some(z => /^[2-9]XL$/.test(z)) || hasTag(p, 'fit:plus') ? 3 : vs.some(z => SIZE_ORDER.indexOf(z) < 0) ? 0 : -4;
  if (vs.indexOf(w) >= 0) return 3;
  return vs.some(z => SIZE_ORDER.indexOf(z) >= 0) ? -4 : 0;   // ไซซ์ตัวเลข (เช่น สูท 20) ยังเทียบไม่ได้ → ไม่บวกไม่ลบ
}
function budgetFit(p, band) {
  const b = budgetOf(band); if (!b) return 0;
  const pr = prRange(p); if (!pr) return 0;
  const cm = campCard(p), price = cm ? cm.price : pr.min;
  if (price >= b[0] && price <= b[1]) return 3;
  if (price < b[0]) return 2;
  return -clampN((price - b[1]) / Math.max(b[1], 300) * 6, 1, 4);
}
function recoScore(p, A2) {
  let s = 0;
  const personal = A2.n > 0 || !!A2.prefs;   // ยังไม่มีข้อมูลของคนนี้ (เข้าครั้งแรก) → ยอดนิยมนำ ของใหม่รอง
  s += clampN(A2.cat[recoCat(p)], -6, 10) * 0.4;
  // หมวดที่ลูกค้าตอบใน LINE = ความตั้งใจชัด: ตรง +5 · ไม่ตรง −2
  if (A2.prefCats && A2.prefCats.length) s += A2.prefCats.indexOf(recoCat(p)) >= 0 ? 5 : -2;
  s += clampN(A2.brand[p.brand], -8, 12) * 0.6;
  s += clampN(A2.prod[p.id], -10, 6) * 0.4;
  s += clampN(ptags(p).all.reduce((n, t) => n + (A2.tag[t] || 0), 0), -4, 6) * 0.5;
  if (A2.prefs) { s += sizeFit(p, A2.prefs.size, A2); s += budgetFit(p, A2.prefs.budget) * (A2.prefs.budgetSrc === 'monthly' ? 0.6 : 1); s += tastePrefFit(p, A2.prefs); }
  if (A2.pop[p.id] != null) s += (personal ? 2.5 : 8) * A2.pop[p.id];
  if (newAt(p)) s += personal ? 3 : 1.5;
  if (A2.bought[p.id]) s -= 6;
  if (isDefect(p)) s -= 4;   // สินค้ามีตำหนิ ไม่ขึ้นนำ
  return s;
}
// สไตล์ / ใส่ไปไหน / ทรง ที่ลูกค้าตอบ → สินค้าที่มีป้ายตรงกัน
const OCC_ANS = { 'ทำงาน': 'occ:work', 'เที่ยว': 'occ:trip', 'ใส่ทุกวัน': 'occ:daily', 'ออกงาน': 'occ:event' };
function tastePrefFit(p, pf) {
  const t = ptags(p); let s = 0;
  if ((pf.styles || []).length && t.sty.some(x => pf.styles.indexOf(x.slice(4)) >= 0)) s += 3;
  if ((pf.occasions || []).some(o => t.occ.indexOf(OCC_ANS[o]) >= 0)) s += 2;
  else if (!(pf.occasions || []).length && (pf.occHint || []).some(o => t.occ.indexOf(OCC_ANS[o]) >= 0)) s += 1;   // ใบ้จากอาชีพ (เบากว่า)
  if (/oversize/i.test(pf.fit || '') && t.fit.indexOf('fit:over') >= 0) s += 2;
  if (pf.fit === 'พอดีตัว' && t.fit.indexOf('fit:over') >= 0) s -= 1;
  return s;
}
const recoActive = () => { const A2 = recoAff(); return A2.n > 0 || !!A2.prefs || Object.keys(A2.pop).length > 0; };
const recoPersonal = () => { const A2 = recoAff(); return A2.n > 0 || !!A2.prefs; };
// เรียง: มีของก่อน → คะแนนมากก่อน → ลำดับเดิม · แบรนด์เดียวกันติดกันไม่เกิน 2 · ช่องที่ 5,10,… ให้แบรนด์ที่ลูกค้ายังไม่เคยดู
function recoRank(list) {
  const A2 = recoAff();
  const sc = list.filter(shown).map((p, i) => ({ p, i, s: recoScore(p, A2), out: totalStock(p) ? 0 : 1 }))
    .sort((a, b) => a.out - b.out || b.s - a.s || a.i - b.i);
  const inS = sc.filter(x => !x.out), outS = sc.filter(x => x.out), res = [];
  const explore = recoPersonal();
  while (inS.length) {
    let k = 0;
    if (explore && res.length % 5 === 4) { const e = inS.findIndex(x => !(x.p.brand in A2.brand)); if (e >= 0) k = e; }
    const l1 = res[res.length - 1], l2 = res[res.length - 2];
    if (k === 0 && l1 && l2 && l1.brand === l2.brand && inS[0].p.brand === l1.brand) { const d = inS.findIndex(x => x.p.brand !== l1.brand); if (d > 0 && d < 8) k = d; }
    res.push(inS.splice(k, 1)[0].p);
  }
  return res.concat(outS.map(x => x.p));
}

/* ---------- โหลดข้อมูล ---------- */
function loadRecoPublic() {
  ckPost('recoPublic').then(j => {
    if (!j || !j.ok) return;
    RECO.pub = { popular: j.popular || [], tags: j.tags || {}, at: j.at || 0 }; RECO.ver++;
    try { localStorage.setItem(RECO_PUB_KEY, JSON.stringify(RECO.pub)); } catch (_) {}
    render();
  }).catch(() => {});
}
function loadReco() {
  if (!A.idToken || RECO.sim) return;
  try { if (sessionStorage.getItem('mera-join') === '1' && !isLoggedIn()) setTimeout(guestJoin, 400); } catch (_) {}
  if (RECO.profSub && A.sub && RECO.profSub !== A.sub) { RECO.prof = null; RECO.ver++; }
  ckPost('reco', { idToken: A.idToken }).then(j => {
    if (!j || !j.ok) return;
    RECO.prof = { prefs: j.prefs || {}, items: j.items || [], bought: j.bought || [] }; RECO.profSub = A.sub; RECO.ver++;
    if (j.questions) RECO.questions = j.questions;
    let ask = false; try { ask = sessionStorage.getItem('mera-ask-taste') === '1'; sessionStorage.removeItem('mera-ask-taste'); } catch (_) {}
    // เด้งเองเฉพาะ: หลังกดสมัครจากหน้าแรก หรือ ตอนเพิ่งเปิดเว็บที่หน้าแรก (ไม่เด้งทับตอนกำลังสั่งซื้อ)
    const boot = S.view === 'home' && performance.now() < 8000 && !tasteSkipped();
    if (tasteNeeded() && (ask || boot) && !RECO.demo && !RECO.tq) setTimeout(tasteOpen, 300);
    try { localStorage.setItem(RECO_ME_KEY, JSON.stringify({ sub: A.sub, prof: RECO.prof })); } catch (_) {}
    if (S.view === 'home') render();
  }).catch(() => {});
}
(function recoStyle() {
  const css = '.otags{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px}.otags i{font-style:normal;font-size:10px;line-height:1;padding:4px 7px;border-radius:999px;background:#F3E9E4;color:#5e4b46}' +
    '.otagrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.otl{font-size:12px;color:var(--mut);margin-right:-2px}' +
    '.otag{border:1px solid #d9cbc5;background:#fff;color:var(--ink2,#3b2f2c);font-size:12px;padding:5px 11px;border-radius:999px;white-space:nowrap;cursor:pointer}.otag.on{background:var(--wine,#841132);border-color:var(--wine,#841132);color:#fff}' +
    '.otagbar{display:flex;gap:8px;padding:10px 16px 0;overflow-x:auto;scrollbar-width:none}' +
    '.link2[data-a=szimg]{margin-top:8px}.asksz{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:13px;font-weight:600;color:#06C755;text-decoration:none}.asksz svg{width:18px;height:18px}';
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- โหมดจำลองลูกค้า (เปิดด้วย ?demo=1) · ใช้ทดลอง/นำเสนอ ไม่บันทึกอะไรลงหลังบ้าน ---------- */
RECO.demo = /[?&]demo=1/.test(location.search);
function recoWhy(p) {
  const A2 = recoAff(), w = [];
  if ((A2.prefCats || []).indexOf(recoCat(p)) >= 0 || (A2.cat[recoCat(p)] || 0) > 0.5) w.push(L('หมวดที่ชอบ', 'liked category'));
  if ((A2.brand[p.brand] || 0) > 0.5) w.push(L('แบรนด์ที่เคยดู', 'viewed brand'));
  if ((A2.brand[p.brand] || 0) < -0.5) w.push(L('แบรนด์ที่ไม่ชอบ', 'disliked brand'));
  if (A2.prefs) { const s = sizeFit(p, A2.prefs.size, A2), b = budgetFit(p, A2.prefs.budget);
    if (isPlus(p)) w.push('Plus size');
    if (s > 0) w.push(L('มีไซซ์', 'has size')); if (s < 0) w.push(L('ไม่มีไซซ์', 'no size'));
    if (b >= 3) w.push(L('ในงบ', 'in budget')); if (b < 0) w.push(L('เกินงบ', 'over budget')); }
  if (A2.prefs && tastePrefFit(p, A2.prefs) > 0) w.push(L('ตรงสไตล์/โอกาสที่ชอบ', 'matches your taste'));
  if (A2.pop[p.id] != null) w.push(L('ยอดนิยม', 'popular'));
  if (newAt(p)) w.push(L('ของใหม่', 'new'));
  if (A2.bought[p.id]) w.push(L('ซื้อแล้ว', 'bought'));
  if (isDefect(p)) w.push(L('มีตำหนิ', 'defect'));
  return w;
}
const demoBadge = p => RECO.demo && recoActive() ? '<span class="rdwhy">' + esc(recoWhy(p).join(' · ')) + '</span>' : '';
const DEMO_PRESETS = [
  ['ชอบเสื้อ+กระโปรง · งบ <300 · M', { categories: ['เสื้อ', 'กระโปรง'], budget: '<300', size: 'M' }],
  ['สาวทำงาน · Plus size · งบ 701+', { categories: ['เสื้อ'], budget: '701+', size: '2XL+' }],
  ['สายกระเป๋า · งบ 300-500', { categories: ['กระเป๋า'], budget: '300-500', size: '' }],
];
function demoSet(prefs) {
  if (!RECO.demoBackup) RECO.demoBackup = { prof: RECO.prof, taste: TASTE };
  TASTE = {};
  RECO.prof = prefs ? { prefs, items: [], bought: [] } : null;
  RECO.demoPrefs = prefs || null; RECO.ver++; render(); demoPanel();
}
function demoPanel() {
  if (!RECO.demo) return;
  let el = document.getElementById('rdemo');
  if (!el) { el = document.createElement('div'); el.id = 'rdemo'; document.body.appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-rd]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      const k = b.getAttribute('data-rd'), v = b.getAttribute('data-v'), cur = Object.assign({ categories: [], budget: '', size: '' }, RECO.demoPrefs || {});
      if (k === 'open') { el.classList.toggle('open'); return; }
      if (k === 'preset') return demoSet(Object.assign({}, DEMO_PRESETS[+v][1]));
      if (k === 'clear') { const bk = RECO.demoBackup; RECO.prof = bk ? bk.prof : null; TASTE = bk ? bk.taste : {}; RECO.demoBackup = null; RECO.demoPrefs = null; RECO.ver++; render(); return demoPanel(); }
      if (k === 'cat') { const i = cur.categories.indexOf(v); if (i >= 0) cur.categories.splice(i, 1); else cur.categories.push(v); }
      if (k === 'budget') cur.budget = cur.budget === v ? '' : v;
      if (k === 'size') cur.size = cur.size === v ? '' : v;
      demoSet(cur); }, true); }
  const P = RECO.demoPrefs || { categories: [], budget: '', size: '' }, open = el.classList.contains('open');
  const chip = (k, v, on, lbl) => '<button data-rd="' + k + '" data-v="' + esc(v) + '" class="' + (on ? 'on' : '') + '">' + esc(lbl || v) + '</button>';
  el.innerHTML = '<button class="rdtog" data-rd="open">🧪 ' + L('จำลองลูกค้า', 'Simulate customer') + (RECO.demoPrefs ? ' ✓' : '') + '</button>' +
    '<div class="rdbody"><b>' + L('ลูกค้าตัวอย่าง', 'Presets') + '</b><div class="rdrow">' + DEMO_PRESETS.map((x, i) => chip('preset', i, false, x[0])).join('') + '</div>' +
    '<b>' + L('หมวดที่ตอบใน LINE', 'Categories') + '</b><div class="rdrow">' + ['เสื้อ', 'กระโปรง', 'กางเกง', 'กระเป๋า', 'รองเท้า', 'เครื่องประดับ'].map(c => chip('cat', c, P.categories.indexOf(c) >= 0)).join('') + '</div>' +
    '<b>' + L('งบ', 'Budget') + '</b><div class="rdrow">' + ['<300', '300-500', '501-700', '701+'].map(c => chip('budget', c, P.budget === c)).join('') + '</div>' +
    '<b>' + L('ไซซ์', 'Size') + '</b><div class="rdrow">' + ['XS', 'S', 'M', 'L', 'XL', '2XL+'].map(c => chip('size', c, P.size === c)).join('') + '</div>' +
    '<div class="rdrow">' + chip('clear', '', false, L('ล้าง / กลับเป็นปกติ', 'Reset')) + '</div>' +
    '<small>' + L('ข้อความแดงใต้การ์ด = เหตุผลที่ขึ้นลำดับนี้ · กดดูสินค้าได้ ระบบนับเป็นความชอบด้วย', 'Red text = why it ranks here') + '</small></div>';
}
if (RECO.demo) {
  const css = '#rdemo{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:60;width:min(500px,94vw)}' +
    '#rdemo .rdtog{display:block;margin:0 auto;background:#1f1a1b;color:#fff;border:0;border-radius:999px;padding:9px 16px;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.25)}' +
    '#rdemo .rdbody{display:none;margin-top:8px;background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px;max-height:60vh;overflow:auto}#rdemo.open .rdbody{display:block}' +
    '#rdemo .rdrow{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}#rdemo .rdrow button{border:1px solid #d9cbc5;background:#fff;border-radius:999px;padding:5px 10px;font-size:12px}#rdemo .rdrow button.on{background:#841132;color:#fff;border-color:#841132}' +
    '.rdwhy{display:block;margin-top:5px;font-size:10px;line-height:1.35;color:#841132}.rdwhy b{background:#841132;color:#fff;border-radius:6px;padding:1px 5px;margin-right:3px}';
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  setTimeout(demoPanel, 300);
}

/* ---------- ยังไม่เป็นสมาชิก: เห็นสินค้า 8 ชิ้นแรก (ขายดี) · ที่เหลือเบลอ + ปุ่มสมัครสมาชิก (ขั้นตอนเดียวกับตอนจองดีล/สั่งซื้อ) ---------- */
const GUEST_LIMIT = 8, FULL_KEY = 'mera-full';
const isLoggedIn = () => {
  if (RECO.sim) return !RECO.sim.guest;                            // โหมดจำลอง
  if ((readMember() || {}).sub) return true;                       // สมัครผ่านหน้าแรกแบบเดิม
  try { if (localStorage.getItem(FULL_KEY) === '1') return true; } catch (_) {}   // สมัคร/ยืนยันสมาชิกผ่านปุ่มนี้แล้ว
  const pf = RECO.prof && RECO.prof.prefs;                          // ล็อกอินแล้วและเคยตอบคำถามสมาชิก
  return !!(A.sub && pf && ((pf.categories || []).length || pf.budget || pf.size));
};
function guestJoin() {
  if (RECO.sim) return simJoin();
  const done = () => { try { localStorage.setItem(FULL_KEY, '1'); sessionStorage.removeItem('mera-join'); sessionStorage.setItem('mera-ask-taste', '1'); } catch (_) {} loadReco(); render(); };
  try { sessionStorage.setItem('mera-join', '1'); } catch (_) {}   // กลับจากหน้าล็อกอิน LINE แล้วทำต่อให้เอง (ตอบคำถามสมาชิก)
  if (window.MeraCheckout && MeraCheckout.requireMember) return MeraCheckout.requireMember(done);
  return gateLogin();
}
function gateGrid(list) {
  if (isLoggedIn() || RECO.demo || list.length <= GUEST_LIMIT) return '<div class="grid2">' + list.map(p => pcard(p)).join('') + '</div>';
  return '<div class="grid2">' + list.slice(0, GUEST_LIMIT).map(p => pcard(p)).join('') + '</div>' +
    '<div class="glock"><div class="grid2 glock-blur" aria-hidden="true" inert>' + list.slice(GUEST_LIMIT, GUEST_LIMIT + 4).map(p => pcard(p)).join('') + '</div>' +
    '<div class="glock-cta"><b>' + L('สมัครสมาชิก Mera เพื่อดูสินค้าทั้งหมด', 'Join Mera to see all products') + '</b>' +
    '<span>' + L('สมัครด้วยบัญชี LINE · Mera จะเลือกสินค้าที่ตรงกับคุณให้', 'Sign up with LINE · we\'ll pick products for you') + '</span>' +
    '<button class="btn-line" data-a="guestJoin">' + IC_LINEG + L('สมัครสมาชิก / เข้าสู่ระบบ', 'Join / Log in') + '</button></div></div>';
}
(function guestStyle() {
  const css = '.glock{position:relative;margin-top:12px}.glock-blur{filter:blur(7px);opacity:.6;pointer-events:none;user-select:none;max-height:520px;overflow:hidden}' +
    '.glock-cta{position:absolute;inset:40px 16px auto;background:#fff;border-radius:18px;padding:18px 16px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:8px;align-items:center}' +
    '.glock-cta b{font-size:17px}.glock-cta span{font-size:13px;color:var(--mut);line-height:1.45}' +
    '.glock-cta .btn-line{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:11px 20px;background:#06C755;color:#fff;font-weight:700;font-size:15px;margin-top:4px}.glock-cta .btn-line svg{width:20px;height:20px}';
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- คำถามความชอบ (ครั้งแรกหลังสมัคร) ----------
 * หมวด/งบ/ไซซ์ = คำถาม waiting list ของ LINE OA → ถามเฉพาะคนที่ยังไม่เคยตอบ
 * สไตล์ / ใส่ไปไหน / ทรง = ถามทุกคนครั้งเดียว · บันทึกที่แท็บ Members (action recoPrefsSave) */
const TQ_DEF = {
  categories: ['เสื้อ', 'กระโปรง', 'กางเกง', 'กระเป๋า', 'รองเท้า', 'เครื่องประดับ'],
  budgets: ['<300', '300-500', '501-700', '701+'],
  sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL+'],
  styles: ['มินิมอล / เบสิก', 'เกาหลี', 'ญี่ปุ่น', 'Y2K', 'สตรีท', 'วินเทจ / เรโทร', 'สวีท / น่ารัก', 'เรียบหรู', 'โบฮีเมียน / ทะเล', 'สปอร์ตี้', 'ร็อค / กรันจ์'],
  occasions: ['ทำงาน', 'เที่ยว', 'ใส่ทุกวัน', 'ออกงาน'],
  fits: ['พอดีตัว', 'หลวมสบาย / Oversize', 'ได้หมด'],
};
const TASTE_SKIP = 'mera-taste-skip';
const tasteQ = () => (RECO.questions && RECO.questions.styles) ? RECO.questions : TQ_DEF;
const tasteNeeded = () => RECO.sim ? !!RECO.sim.needTaste : tasteNeededReal();
const tasteNeededReal = () => { const pf = RECO.prof && RECO.prof.prefs; return !!(A.sub || A.idToken) && !!pf && pf.answered && !pf.answered.taste; };
const tasteSkipped = () => { try { return localStorage.getItem(TASTE_SKIP) === '1'; } catch (_) { return false; } };
function tasteOpen() {
  const pf = (RECO.prof && RECO.prof.prefs) || {};
  RECO.tq = { needLine: !(pf.answered && pf.answered.line), a: { categories: (pf.categories || []).slice(), budget: pf.budget || '', size: pf.size || '', styles: (pf.styles || []).slice(), occasions: (pf.occasions || []).slice(), fit: pf.fit || '' }, err: '', busy: false };
  tasteRender();
}
function tasteClose(skip) { if (skip && !RECO.sim) { try { localStorage.setItem(TASTE_SKIP, '1'); } catch (_) {} } RECO.tq = null; const el = document.getElementById('rtaste'); if (el) el.remove(); render(); }
// ทีละข้อ + "ข้อ n จาก N" + แถบความคืบหน้า · ข้อที่เลือกได้ข้อเดียวไปข้อถัดไปเองทันที
function tasteSteps() {
  const Q = tasteQ(), T = RECO.tq, st = [];
  if (T.needLine) st.push(
    { k: 'categories', multi: true, req: true, opts: Q.categories.concat(['ทุกหมวด']), t: L('สนใจสินค้าหมวดไหน', 'Which categories?'), sub: L('เลือกได้หลายข้อ', 'Pick any') },
    { k: 'size', req: true, opts: Q.sizes, t: L('ปกติใส่ไซซ์อะไร', 'Your usual size'), sub: L('ใช้แนะนำไซซ์ที่พอดีกับคุณ', 'So we can suggest the right size') },
    { k: 'budget', req: true, opts: Q.budgets, t: L('งบต่อชิ้นประมาณเท่าไร (บาท)', 'Budget per item (THB)'), sub: '' });
  st.push(
    { k: 'occasions', multi: true, opts: Q.occasions, t: L('ส่วนใหญ่แต่งตัวไปที่ไหน', 'Where do you usually wear it?'), sub: L('เลือกได้หลายข้อ', 'Pick any') },
    { k: 'fit', opts: Q.fits, t: L('ชอบทรงแบบไหน', 'Preferred fit'), sub: '' },
    { k: 'styles', multi: true, opts: Q.styles, t: L('สไตล์ที่ชอบ', 'Styles you like'), sub: L('เลือกได้สูงสุด 3', 'Up to 3') });
  return st;
}
function tasteRender() {
  const T = RECO.tq; if (!T) return;
  let el = document.getElementById('rtaste');
  if (!el) {
    el = document.createElement('div'); el.id = 'rtaste'; document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-tq]'); if (!b || !RECO.tq) return; e.preventDefault();
      const T1 = RECO.tq, k = b.getAttribute('data-tq'), v = b.getAttribute('data-v'), A1 = T1.a, steps = tasteSteps(), cur = steps[T1.i];
      if (k === 'skip') return tasteClose(true);
      if (k === 'back') { T1.i = Math.max(0, T1.i - 1); T1.err = ''; return tasteRender(); }
      if (k === 'next') {
        const has = cur.multi ? A1[cur.k].length : A1[cur.k];
        if (cur.req && !has) { T1.err = L('เลือกอย่างน้อย 1 ข้อนะคะ', 'Please pick one'); return tasteRender(); }
        if (T1.i < steps.length - 1) { T1.i++; T1.err = ''; return tasteRender(); }
        return tastePost();
      }
      if (cur.multi) {
        if (k === 'categories' && v === 'ทุกหมวด') A1.categories = A1.categories[0] === 'ทุกหมวด' ? [] : ['ทุกหมวด'];
        else { const arr = A1[k].filter(x => x !== 'ทุกหมวด'), i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else if (k !== 'styles' || arr.length < 3) arr.push(v); A1[k] = arr; }
        T1.err = ''; return tasteRender();
      }
      A1[k] = v; T1.err = ''; tasteRender();
      if (T1.i < steps.length - 1) setTimeout(() => { if (RECO.tq === T1 && T1.a[k] === v) { T1.i++; tasteRender(); } }, 280);
    });
  }
  const steps = tasteSteps(); T.i = Math.min(T.i || 0, steps.length - 1);
  const cur = steps[T.i], a = T.a, n = steps.length, last = T.i === n - 1;
  const has = cur.multi ? a[cur.k].length : a[cur.k];
  const pct = Math.round(((T.i + (has ? 1 : 0.35)) / n) * 100);
  const chips = '<div class="tqrow">' + cur.opts.map(o => { const on = cur.multi ? a[cur.k].indexOf(o) >= 0 : a[cur.k] === o; return '<button data-tq="' + cur.k + '" data-v="' + esc(o) + '" class="' + (on ? 'on' : '') + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  const nextTxt = T.busy ? L('กำลังบันทึก…', 'Saving…') : last ? L('ดูสินค้าที่เลือกให้คุณ', 'See my picks') : (!cur.req && !has) ? L('ข้ามข้อนี้', 'Skip this one') : L('ถัดไป', 'Next');
  el.innerHTML = '<div class="tqbg"></div><div class="tqbox" role="dialog" aria-modal="true">' +
    '<div class="tqtop">' + (T.i ? '<button class="tqback" data-tq="back" aria-label="back">‹</button>' : '<span></span>') +
    '<span class="tqcount">' + L('ข้อ ' + (T.i + 1) + ' จาก ' + n, (T.i + 1) + ' of ' + n) + '</span><button class="tqx" data-tq="skip">' + L('ไว้ทีหลัง', 'Later') + '</button></div>' +
    '<div class="tqbar"><i style="width:' + pct + '%"></i></div>' +
    (T.i === 0 ? '<p class="tqintro">' + L('ตอบ ' + n + ' ข้อสั้น ๆ เพื่อให้ Mera ช่วยเลือกสินค้าที่ตรงกับคุณมากขึ้น', n + ' quick questions so Mera can pick what suits you') + '</p>' : '') +
    '<div class="tqbody"><div class="tqsec"><b>' + cur.t + '</b>' + (cur.sub ? '<small>' + cur.sub + '</small>' : '') + chips + '</div></div>' +
    '<div class="tqfoot">' + (T.err ? '<p class="tqerr">' + esc(T.err) + '</p>' : '') +
    ((cur.multi || last || (!cur.req && !has)) ? '<button class="tqsave' + ((!has && !cur.req && !last) ? ' ghost' : '') + '" data-tq="next"' + (T.busy ? ' disabled' : '') + '>' + nextTxt + '</button>' : '') +
    '</div></div>';
}
function tastePost() {
  const T = RECO.tq, a = T.a;
  if (RECO.sim) {   // จำลอง: ไม่ส่งไปหลังบ้าน ใช้คำตอบเรียงสินค้าในหน้านี้เท่านั้น
    const pf = Object.assign({}, RECO.prof.prefs, { styles: a.styles, occasions: a.occasions, fit: a.fit, answered: { line: true, taste: true } });
    if (T.needLine) Object.assign(pf, { categories: a.categories, budget: a.budget, size: a.size });
    RECO.prof.prefs = pf; RECO.sim.needTaste = false; RECO.ver++; tasteClose(false); simPanel(); scrollToId('z-shop');
    if (typeof toast === 'function') toast(L('จำลอง: เรียงสินค้าตามคำตอบแล้ว (ไม่ได้บันทึกจริง)', 'Simulated: re-ranked, nothing saved'));
    return;
  }
  const tok = A.idToken || (window.liff && liff.getIDToken && liff.getIDToken()) || '';
  T.busy = true; tasteRender();
  ckPost('recoPrefsSave', { idToken: tok, answers: a }).then(j => {
    if (!j || !j.ok) throw new Error((j && j.error) || 'save');
    if (RECO.prof) RECO.prof.prefs = j.prefs; else RECO.prof = { prefs: j.prefs, items: [], bought: [] };
    RECO.ver++; try { localStorage.setItem(RECO_ME_KEY, JSON.stringify({ sub: A.sub, prof: RECO.prof })); localStorage.setItem(FULL_KEY, '1'); } catch (_) {}
    tasteClose(false); scrollToId('z-shop');
  }).catch(() => { T.busy = false; T.err = L('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'Could not save, please try again'); tasteRender(); });
}
// การ์ดเล็กเหนือสินค้าทั้งหมด สำหรับสมาชิกที่ยังไม่ได้ตอบ (เช่น สมัครตอนสั่งซื้อ)
// ปุ่มลอยมุมขวาล่าง: ไอคอนประกาย ✦ + กล่องข้อความสีชมพู · กด × = ย่อเหลือแค่ไอคอน (ยังกดได้)
const FAB_MIN = 'mera-fab-min';
const fabMin = () => { try { return sessionStorage.getItem(FAB_MIN) === '1'; } catch (_) { return false; } };
function tasteFabMin() { try { sessionStorage.setItem(FAB_MIN, '1'); } catch (_) {} render(); }
const IC_SPARK = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5z" fill="#841132"/><path d="M19 15.5c.25 1.9 1.1 2.75 3 3-1.9.25-2.75 1.1-3 3-.25-1.9-1.1-2.75-3-3 1.9-.25 2.75-1.1 3-3z" fill="#E8798A"/></svg>';
const tasteCard = () => (tasteNeeded() && !RECO.demo) ? '<div class="tqfab' + (fabMin() ? ' min' : '') + '">' +
  (fabMin() ? '' : '<div class="tqbub"><button class="tqbx" data-a="tasteFabMin" aria-label="' + L('ย่อ', 'Minimise') + '">×</button>' +
    '<button class="tqbt" data-a="tasteOpen"><b>' + L('ให้ Mera ช่วยเลือกให้ไหม?', 'Let Mera pick for you?') + '</b><span>' + L('บอกหน่อยว่าชอบแบบไหน เดี๋ยวเลือกที่ใช่ให้', 'Tell us your style, we\'ll find your picks') + ' 💕</span></button></div>') +
  '<button class="tqav" data-a="tasteOpen" aria-label="' + L('ให้ Mera ช่วยเลือกสินค้า', 'Let Mera pick') + '">' + IC_SPARK + '</button></div>' : '';
(function tasteStyle() {
  const css = '#rtaste{position:fixed;inset:0;z-index:80}#rtaste .tqbg{position:absolute;inset:0;background:rgba(20,10,12,.45)}' +
    '#rtaste .tqbox{position:absolute;left:0;right:0;bottom:0;max-height:92vh;background:#fff;border-radius:22px 22px 0 0;display:flex;flex-direction:column;max-width:560px;margin:0 auto}' +
    '#rtaste .tqtop{display:grid;grid-template-columns:44px 1fr auto;align-items:center;padding:12px 14px 6px}#rtaste .tqback{border:0;background:none;font-size:28px;line-height:1;color:#841132}#rtaste .tqcount{text-align:center;font-size:13px;color:var(--mut);font-weight:600}#rtaste .tqx{border:0;background:none;color:var(--mut);font-size:13px}' +
    '#rtaste .tqbar{height:6px;margin:0 18px;background:#f3e7e3;border-radius:9px;overflow:hidden}#rtaste .tqbar i{display:block;height:100%;background:#841132;border-radius:9px;transition:width .3s}#rtaste .tqintro{margin:12px 18px 0;font-size:13px;color:var(--mut)}#rtaste .tqbody{min-height:250px}#rtaste .tqgift{margin:12px 18px 0;padding:10px 12px;border-radius:12px;background:#FBF3F0;color:#841132;font-size:13px;font-weight:600}#rtaste .tqsec b{font-size:20px}#rtaste .tqsave.ghost{background:#fff;color:#841132;border:1px solid #841132}' +
    '#rtaste .tqbody{overflow:auto;padding:0 18px 8px}#rtaste .tqsec{padding:12px 0;border-top:1px solid #f0e6e2}#rtaste .tqsec b{font-size:15px}#rtaste .tqsec small{display:block;color:var(--mut);font-size:12px;margin-top:2px}' +
    '#rtaste .tqrow{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#rtaste .tqrow button{border:1px solid #d9cbc5;background:#fff;border-radius:999px;padding:8px 14px;font-size:14px}#rtaste .tqrow button.on{background:#841132;border-color:#841132;color:#fff}' +
    '#rtaste .tqfoot{padding:10px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid #f0e6e2;display:flex;flex-direction:column;gap:6px}#rtaste .tqsave{border:0;border-radius:999px;background:#841132;color:#fff;font-weight:700;font-size:16px;padding:13px}#rtaste .tqsave[disabled]{opacity:.6}' +
    '#rtaste .tqskip{border:0;background:none;color:var(--mut);font-size:13px;padding:6px}#rtaste .tqerr{color:#b3261e;font-size:13px;margin:0;text-align:center}' +
    '.tqfab{position:fixed;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:55;display:flex;align-items:flex-end;gap:6px;animation:tqpop .5s cubic-bezier(.3,1.6,.5,1) both}body:has(#rsim) .tqfab{bottom:calc(132px + env(safe-area-inset-bottom))}' +
    '.tqbub{position:relative;max-width:212px;background:#FEBFC7;border-radius:18px 18px 6px 18px;padding:10px 14px 10px 12px;box-shadow:0 6px 18px rgba(132,17,50,.18);margin-bottom:22px}' +
    '.tqbub:after{content:"";position:absolute;right:-7px;bottom:6px;border:8px solid transparent;border-left-color:#FEBFC7;border-right:0}' +
    '.tqbt{display:flex;flex-direction:column;gap:2px;border:0;background:none;padding:0;text-align:left;color:#841132}.tqbt b{font-size:14px;line-height:1.3}.tqbt span{font-size:12px;line-height:1.35;color:#9b3a52}' +
    '.tqbx{position:absolute;left:-8px;top:-8px;width:22px;height:22px;border-radius:50%;border:0;background:#fff;color:#841132;font-size:15px;line-height:20px;padding:0;box-shadow:0 2px 6px rgba(0,0,0,.15)}' +
    '.tqav{position:relative;width:54px;height:54px;border-radius:50%;border:3px solid #FEBFC7;background:#FFFBED;display:grid;place-items:center;padding:0;box-shadow:0 6px 18px rgba(132,17,50,.22);animation:tqbob 2.6s ease-in-out 1s 3}' +
    '.tqfab.min .tqav:after{content:"";position:absolute;top:2px;right:2px;width:11px;height:11px;border-radius:50%;background:#E8798A;border:2px solid #FFFBED}' +
    '@keyframes tqpop{from{opacity:0;transform:translateY(16px) scale(.9)}to{opacity:1;transform:none}}@keyframes tqbob{0%,100%{transform:none}50%{transform:translateY(-5px) rotate(-6deg)}}' +
    '@media (prefers-reduced-motion:reduce){.tqfab,.tqav{animation:none}}';
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();


/* ---------- โหมดจำลองขั้นตอนลูกค้า (เปิดด้วย ?sim=1) ----------
 * ใช้ดูหน้าเบลอ / หน้าสมัคร / คำถามความชอบ ซ้ำได้เรื่อย ๆ แม้เคยล็อกอินแล้ว
 * ไม่บันทึกอะไรลงชีตหรือเครื่อง · ปิดแท็บหรือเปิดลิงก์ปกติ = กลับเป็นปกติ */
RECO.sim = /[?&]sim=1/.test(location.search) ? { guest: true, needTaste: false, step: 'guest' } : null;
const SIM_EMPTY = () => ({ categories: [], budget: '', size: '', styles: [], occasions: [], fit: '', answered: { line: false, taste: false } });
const SIM_LINE = () => Object.assign(SIM_EMPTY(), { categories: ['เสื้อ', 'กระโปรง'], budget: '300-500', size: 'M', answered: { line: true, taste: false } });
function simSet(step) {
  const S2 = RECO.sim; S2.step = step; RECO.tq = null; const q = document.getElementById('rtaste'); if (q) q.remove(); simJoinClose();
  TASTE = {};
  if (step === 'guest') { S2.guest = true; S2.needTaste = false; RECO.prof = null; }
  if (step === 'new') { S2.guest = false; S2.needTaste = true; RECO.prof = { prefs: SIM_EMPTY(), items: [], bought: [] }; }
  if (step === 'line') { S2.guest = false; S2.needTaste = true; RECO.prof = { prefs: SIM_LINE(), items: [], bought: [] }; }
  if (step === 'card') { S2.guest = false; S2.needTaste = true; RECO.prof = { prefs: SIM_LINE(), items: [], bought: [] }; }
  RECO.ver++; render(); simPanel();
  if (step === 'new' || step === 'line') setTimeout(tasteOpen, 250);
  if (step === 'guest' || step === 'card') setTimeout(() => scrollToId('z-shop'), 200);
}
function simJoin() {
  let el = document.getElementById('rsimjoin'); if (!el) { el = document.createElement('div'); el.id = 'rsimjoin'; document.body.appendChild(el); }
  el.innerHTML = '<div class="sjbg"></div><div class="sjbox"><b>' + L('(จำลอง) ขั้นตอนสมัคร Mera Member', '(Sim) Mera Member sign-up') + '</b>' +
    '<p>' + L('ของจริงตรงนี้ลูกค้าจะ: 1) ล็อกอินด้วย LINE  2) ตอบ 6 ข้อของสมาชิก (อายุ เพศ อาชีพ รายได้ พื้นที่ งบแฟชั่น) + ยอมรับนโยบาย', 'Real flow: LINE login, then the 6 member questions + policy') + '</p>' +
    '<button data-sj="new">' + L('สมัครเสร็จ → ลูกค้าที่ยังไม่เคยตอบใน LINE OA', 'Done → never answered in LINE OA') + '</button>' +
    '<button data-sj="line" class="alt">' + L('สมัครเสร็จ → ลูกค้าที่ตอบใน LINE OA แล้ว', 'Done → already answered in LINE OA') + '</button>' +
    '<button data-sj="x" class="txt">' + L('ปิด', 'Close') + '</button></div>';
  el.onclick = e => { const b = e.target.closest('[data-sj]'); if (!b) return; const k = b.getAttribute('data-sj'); simJoinClose(); if (k !== 'x') simSet(k); };
}
function simJoinClose() { const el = document.getElementById('rsimjoin'); if (el) el.remove(); }
function simPanel() {
  if (!RECO.sim) return;
  let el = document.getElementById('rsim');
  if (!el) { el = document.createElement('div'); el.id = 'rsim'; document.body.appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-rs]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      const k = b.getAttribute('data-rs'); if (k === 'open') { el.classList.toggle('open'); return; } el.classList.remove('open'); simSet(k); }, true); }
  const cur = RECO.sim.step, btn = (k, t) => '<button data-rs="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + t + '</button>';
  el.innerHTML = '<button class="rstog" data-rs="open">🧪 ' + L('จำลองขั้นตอนลูกค้า', 'Simulate flow') + '</button><div class="rsbody">' +
    btn('guest', L('1. ยังไม่ล็อกอิน (เห็น 8 ชิ้น + เบลอ)', '1. Guest (8 items + blur)')) +
    btn('new', L('2. สมัครแล้ว · ยังไม่เคยตอบใน LINE (คำถาม 6 ข้อ)', '2. New member (6 questions)')) +
    btn('line', L('3. สมัครแล้ว · ตอบใน LINE แล้ว (คำถาม 3 ข้อ)', '3. LINE-answered (3 questions)')) +
    btn('card', L('4. กด "ไว้ทีหลัง" แล้ว (การ์ดชวนตอบ)', '4. Skipped (reminder card)')) +
    '<small>' + L('โหมดจำลอง: ไม่บันทึกอะไรจริง · เปิด meraofficial.co/staging-reco/ แบบไม่มี ?sim=1 = กลับเป็นปกติ', 'Simulation only: nothing is saved') + '</small></div>';
}
if (RECO.sim) {
  const css = '#rsim{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:90;width:min(500px,94vw)}' +
    '#rsim .rstog{display:block;margin:0 auto;background:#1f1a1b;color:#fff;border:0;border-radius:999px;padding:9px 16px;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.25)}' +
    '#rsim .rsbody{display:none;margin-top:8px;background:#fff;border-radius:16px;padding:10px;box-shadow:0 8px 30px rgba(0,0,0,.25)}#rsim.open .rsbody{display:flex;flex-direction:column;gap:6px}' +
    '#rsim .rsbody button{text-align:left;border:1px solid #d9cbc5;background:#fff;border-radius:12px;padding:10px 12px;font-size:13px}#rsim .rsbody button.on{border-color:#841132;color:#841132;font-weight:700}#rsim small{color:var(--mut);font-size:11px;padding:2px 4px}' +
    'body:has(#rsimjoin) #rsim,body:has(#rtaste) #rsim{display:none}#rsimjoin{position:fixed;inset:0;z-index:85}#rsimjoin .sjbg{position:absolute;inset:0;background:rgba(20,10,12,.45)}#rsimjoin .sjbox{position:absolute;left:0;right:0;bottom:0;max-width:560px;margin:0 auto;background:#fff;border-radius:22px 22px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px}' +
    '#rsimjoin b{font-size:17px}#rsimjoin p{margin:0;font-size:13px;color:var(--mut);line-height:1.5}#rsimjoin button{border:0;border-radius:999px;background:#841132;color:#fff;font-weight:700;font-size:15px;padding:12px}#rsimjoin button.alt{background:#fff;color:#841132;border:1px solid #841132}#rsimjoin button.txt{background:none;color:var(--mut);font-weight:400;font-size:13px}';
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  setTimeout(() => { simPanel(); RECO.ver++; render(); }, 300);
}
