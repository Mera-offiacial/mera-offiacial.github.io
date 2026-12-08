/**
 * Mera Seller — แบรนด์ลงสินค้าใหม่เองในหน้าแบรนด์ (แทน Google Form) · 8 ธ.ค. 2026
 * ------------------------------------------------------------
 * วางเป็นไฟล์ใหม่ในโปรเจกต์ Apps Script "Inventory + GB" (ใต้ Web_BrandStock.gs)
 * แก้ไฟล์เดิม 2 บรรทัด:
 *   1) Web_Order.gs ในฟังก์ชัน webRoute_(b) ต่อจากบรรทัดของ Web_BrandStock:
 *        const bnp = webBrandNewRoute_(b); if (bnp) return bnp;
 *   2) Web_BrandStock.gs บรรทัดแรกในฟังก์ชัน bstApply_(p):
 *        if (p && p.type === 'new') return bnpApply_(p);
 * แล้ว Deploy → Manage deployments → Edit → New version (ห้ามกด New deployment)
 *
 * สิ่งที่ไฟล์นี้ทำ
 *  - brandNewPhoto {key, photo{mime,data}}   อัปโหลดรูปทีละรูป (หน้าเว็บย่อรูปก่อนส่ง) → {url}
 *  - brandNewProduct {key, clientRef, product{...}}
 *       ข้อมูลเหมือนฟอร์มลงสินค้าของมีร่า (ฟอร์มยาว): ชื่อ หมวด ราคาเดิม ราคาขาย สี/ไซซ์/จำนวน รูปแยกตามสี (บังคับ)
 *       + ประเภทย่อย โอกาสใช้งาน วัสดุ ขนาด/สัดส่วน รายละเอียด ที่มาสินค้า ลิงก์ช่องทางอื่น รหัสสินค้าของแบรนด์ (ไม่บังคับ)
 *       → แถวใหม่ในแท็บ Product Edits (Status = Pending, Payload.type = new) + แจ้งกลุ่ม LINE แอดมิน
 *       ทีมเลือก Status = Approved → bnpApply_: SKU ใหม่ใน Product Database + รูปตามสี (Mera Admin › Images)
 *       + รายละเอียด (Mera Admin › Product Details) + LINE แจ้งกลุ่มแบรนด์ (bstDecide_ เดิม)
 *  - brandNewList {key}   คำขอลงสินค้าใหม่ของแบรนด์ 30 วันล่าสุด (รอตรวจ / ผ่าน / ไม่ผ่าน)
 *
 * ใช้ของเดิม: Web_BrandStock.gs (bstBrand_, bstRows_, bstEditSheet_, bstEditRows_, bstNotifyText_, bstNorm_, BST)
 *            Web_Admin.gs (admFolder_, admSheet_, admImgTab_, admKey_, ADM) · Web_Order.gs (webWithLock_, webErr_, webProp_, webSS_, webHeads_)
 */
const BNP = {
  MAX_COLORS: 8,
  MAX_SIZES: 12,
  MAX_PER_COLOR: 5,      // รูปต่อสี
  MAX_COMMON: 5,         // รูปที่ใช้ได้ทุกสี
  MAX_SIZE_IMGS: 3,      // รูปตารางไซซ์
  MAX_QTY: 500,          // ต่อสี/ไซซ์
  MAX_PHOTO_BYTES: 5 * 1024 * 1024,
  UP_TTL: 21600,         // จำรูปที่อัปโหลดไว้ 6 ชม. (ต้องกดส่งภายในนี้)
  OCCASIONS: ['ใช้ทุกวัน', 'ทำงาน', 'ท่องเที่ยว', 'ออกงาน'],
  STYLES: ['มินิมอล / เบสิก', 'เกาหลี', 'ญี่ปุ่น', 'Y2K', 'สตรีท', 'วินเทจ / เรโทร', 'สวีท / น่ารัก', 'เรียบหรู', 'โบฮีเมียน / ทะเล', 'สปอร์ตี้', 'ร็อค / กรันจ์'],
  FITS: ['ไซซ์ทั่วไป', 'Plus size', 'ตัวเล็ก (Petite)', 'ฟรีไซซ์ / Oversize'],
  GENDERS: ['ผู้หญิง', 'ผู้ชาย', 'Unisex'],
  SOURCES: ['คอลเลกชันก่อนหน้า', 'ไซส์ / สี เหลือ', 'สต็อกเกิน', 'สินค้ามีตำหนิเล็กน้อย'],
};

function webBrandNewRoute_(b) {
  switch (b && b.action) {
    case 'brandNewPhoto': return bnpPhoto_(b);
    case 'brandNewProduct': return bnpCreate_(b);
    case 'brandNewList': return bnpListView_(b);
    default: return null;
  }
}

/* ---------- อัปโหลดรูปทีละรูป ---------- */
function bnpUpKey_(brand) { return 'bnp_up_' + bstNorm_(brand).replace(/[^a-z0-9ก-๙]+/g, '').slice(0, 60); }
function bnpUploaded_(brand) {
  try { return JSON.parse(CacheService.getScriptCache().get(bnpUpKey_(brand)) || '[]'); } catch (e) { return []; }
}
function bnpPhoto_(b) {
  const who = bstBrand_(b), brand = who.name, p = b.photo || {};
  const mime = String(p.mime || '');
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw webErr_('BAD_PHOTO', 'รองรับรูป JPG / PNG / WEBP เท่านั้นค่ะ');
  const data = String(p.data || '').replace(/^data:[^,]+,/, '');
  if (!data) throw webErr_('BAD_PHOTO', 'ไม่พบรูป ลองเลือกใหม่นะคะ');
  if (data.length * 0.75 > BNP.MAX_PHOTO_BYTES) throw webErr_('BAD_PHOTO', 'รูปใหญ่เกิน 5 MB ค่ะ');
  const ext = mime.split('/')[1].replace('jpeg', 'jpg');
  const name = 'brandnew_' + bstNorm_(brand).replace(/[^a-z0-9]+/g, '') + '_' + Utilities.formatDate(new Date(), BST.TZ, 'yyyyMMdd_HHmmss') + '_' + Math.random().toString(36).slice(2, 6) + '.' + ext;
  const file = admFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(data), mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const id = file.getId(), url = 'https://lh3.googleusercontent.com/d/' + id;
  webWithLock_(() => {
    const list = bnpUploaded_(brand); list.push(id);
    CacheService.getScriptCache().put(bnpUpKey_(brand), JSON.stringify(list.slice(-200)), BNP.UP_TTL);
  });
  return { ok: true, url };
}

/* ---------- ตรวจข้อมูลจากหน้าเว็บ ---------- */
function bnpTxt_(v, max) { return String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, max); }
function bnpNum_(v) { const n = Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; }
function bnpPick_(arr, allowed, max) {
  const out = [];
  (Array.isArray(arr) ? arr : []).forEach(x => { const t = bnpTxt_(x, 60); if (t && out.indexOf(t) < 0 && (!allowed || allowed.indexOf(t) >= 0 || /^อื่น ๆ:/.test(t))) out.push(t); });
  return out.slice(0, max || 10);
}
// คืนข้อมูลที่ทำความสะอาดแล้ว · ผิด = throw webErr_ ข้อความไทยพร้อมโชว์แบรนด์
function bnpClean_(raw, brand, uploaded) {
  const P = raw && typeof raw === 'object' ? raw : {};
  const bad = m => webErr_('BAD_NEW', m);
  const own = u => { const m = String(u || '').match(/^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{20,})$/); return m && uploaded.indexOf(m[1]) >= 0; };
  const name = bnpTxt_(P.name, 120).replace(/\s+/g, ' ');
  if (!name) throw bad('ใส่ชื่อสินค้าด้วยนะคะ');
  const category = bnpTxt_(P.category, 40);
  if (!category) throw bad('เลือกหมวดหมู่สินค้าด้วยนะคะ');
  const orig = bnpNum_(P.orig), price = bnpNum_(P.price);
  if (!(orig > 0) || orig > 100000) throw bad('ใส่ราคาเดิม (ราคาเต็มก่อนลด) ด้วยนะคะ');
  if (!(price > 0) || price > 100000) throw bad('ใส่ราคาขายบนมีร่าด้วยนะคะ');
  if (price > orig) throw bad('ราคาขายบนมีร่าต้องไม่เกินราคาเดิมค่ะ');

  const colors = [], seen = {};
  const list = Array.isArray(P.colors) ? P.colors : [];
  if (!list.length) throw bad('เพิ่มสีอย่างน้อย 1 สีนะคะ');
  if (list.length > BNP.MAX_COLORS) throw bad('ลงได้ไม่เกิน ' + BNP.MAX_COLORS + ' สีต่อสินค้า ถ้ามีมากกว่านี้ลงเป็นสินค้าแยกนะคะ');
  list.forEach((c, i) => {
    const cn = bnpTxt_(c && c.name, 40) || (list.length === 1 ? 'ไม่ระบุสี' : '');
    if (!cn) throw bad('ใส่ชื่อสีที่ ' + (i + 1) + ' ด้วยนะคะ');
    if (seen[bstNorm_(cn)]) throw bad('มีสี "' + cn + '" ซ้ำกัน รวมไว้ในสีเดียวนะคะ');
    seen[bstNorm_(cn)] = 1;
    const sizes = [], ss = {};
    (Array.isArray(c.sizes) ? c.sizes : []).forEach(s => {
      const sz = bnpTxt_(s && s.size, 30) || '-', q = Math.floor(Number(s && s.qty));
      if (ss[bstNorm_(sz)]) throw bad('สี ' + cn + ': ไซซ์ ' + sz + ' ซ้ำกันค่ะ');
      ss[bstNorm_(sz)] = 1;
      if (!isFinite(q) || q < 1 || q > BNP.MAX_QTY) throw bad('สี ' + cn + ' ไซซ์ ' + (sz === '-' ? '(ไม่มีไซซ์)' : sz) + ': ใส่จำนวน 1–' + BNP.MAX_QTY + ' ชิ้นค่ะ');
      sizes.push({ size: sz, qty: q });
    });
    if (!sizes.length) throw bad('สี ' + cn + ': เลือกไซซ์และใส่จำนวนด้วยนะคะ');
    if (sizes.length > BNP.MAX_SIZES) throw bad('สี ' + cn + ': ไซซ์ได้ไม่เกิน ' + BNP.MAX_SIZES + ' แบบค่ะ');
    const photos = (Array.isArray(c.photos) ? c.photos : []).map(String);
    if (!photos.length) throw bad('สี ' + cn + ': ใส่รูปของสีนี้อย่างน้อย 1 รูปนะคะ');
    if (photos.length > BNP.MAX_PER_COLOR) throw bad('สี ' + cn + ': รูปได้ไม่เกิน ' + BNP.MAX_PER_COLOR + ' รูปค่ะ');
    if (!photos.every(own)) throw bad('รูปบางรูปหมดอายุแล้ว ลบแล้วเพิ่มรูปใหม่อีกครั้งนะคะ');
    colors.push({ name: cn, sizes, photos, desc: bnpTxt_(c.desc, 300) });
  });
  const common = (Array.isArray(P.commonPhotos) ? P.commonPhotos : []).map(String);
  if (common.length > BNP.MAX_COMMON) throw bad('รูปที่ใช้ได้ทุกสีได้ไม่เกิน ' + BNP.MAX_COMMON + ' รูปค่ะ');
  if (!common.every(own)) throw bad('รูปบางรูปหมดอายุแล้ว ลบแล้วเพิ่มรูปใหม่อีกครั้งนะคะ');
  const sizeImgs = (Array.isArray(P.sizeChartPhotos) ? P.sizeChartPhotos : []).map(String);
  if (sizeImgs.length > BNP.MAX_SIZE_IMGS) throw bad('รูปตารางไซซ์ได้ไม่เกิน ' + BNP.MAX_SIZE_IMGS + ' รูปค่ะ');
  if (!sizeImgs.every(own)) throw bad('รูปบางรูปหมดอายุแล้ว ลบแล้วเพิ่มรูปใหม่อีกครั้งนะคะ');
  const weight = Math.round(bnpNum_(P.weight)), D = P.dims && typeof P.dims === 'object' ? P.dims : {};
  const dims = { w: bnpNum_(D.w), l: bnpNum_(D.l), h: bnpNum_(D.h) };
  if (!(weight > 0) || weight > 50000) throw bad('ใส่น้ำหนักพัสดุ (กรัม) ด้วยนะคะ');
  if (!(dims.w > 0 && dims.l > 0 && dims.h > 0) || dims.w > 300 || dims.l > 300 || dims.h > 300) throw bad('ใส่ขนาดพัสดุ กว้าง × ยาว × สูง (ซม.) ให้ครบนะคะ');
  if (P.ship !== true) throw bad('ติ๊กยืนยันว่าจัดส่งได้ภายใน 1–3 วันทำการก่อนนะคะ');
  if (P.consent !== true) throw bad('ติ๊กยืนยันการรับรองสภาพสินค้าก่อนนะคะ');
  const total = colors.reduce((n, c) => n + c.sizes.reduce((m, s) => m + s.qty, 0), 0);
  return {
    name, category, orig, price, colors, commonPhotos: common, sizeChartPhotos: sizeImgs, weight, dims, total,
    subType: bnpTxt_(P.subType, 80), style: bnpPick_(P.style, BNP.STYLES, 3),
    fit: BNP.FITS.indexOf(String(P.fit || '')) >= 0 ? String(P.fit) : '', gender: BNP.GENDERS.indexOf(String(P.gender || '')) >= 0 ? String(P.gender) : '', occasions: bnpPick_(P.occasions, BNP.OCCASIONS, 6), material: bnpTxt_(P.material, 300),
    sizeChart: bnpTxt_(P.sizeChart, 2000), detail: bnpTxt_(P.detail, 2000), sources: bnpPick_(P.sources, BNP.SOURCES, 6),
    links: bnpTxt_(P.links, 1000), brandSku: bnpTxt_(P.brandSku, 60), ship: true, consent: true,
  };
}
function bnpVarCount_(d) { return d.colors.reduce((n, c) => n + c.sizes.length, 0); }
function bnpSummary_(d) {
  const L = [];
  L.push('สินค้าใหม่ · ' + d.category + (d.subType ? ' / ' + d.subType : ''));
  const tag = [d.fit, (d.style || []).join(', '), d.gender].filter(Boolean).join(' · ');
  if (tag) L.push('แนว: ' + tag);
  L.push('ราคาเดิม ' + d.orig + ' → ขายบนมีร่า ' + d.price + ' บาท (ลด ' + Math.round((1 - d.price / d.orig) * 100) + '%)');
  d.colors.forEach(c => L.push('สี ' + c.name + ': ' + c.sizes.map(s => (s.size === '-' ? 'ไม่มีไซซ์' : s.size) + ' ' + s.qty).join(', ') + ' · รูป ' + c.photos.length));
  if (d.commonPhotos.length) L.push('รูปใช้ได้ทุกสี ' + d.commonPhotos.length + ' รูป');
  if ((d.sizeChartPhotos || []).length) L.push('รูปตารางไซซ์ ' + d.sizeChartPhotos.length + ' รูป');
  if (d.weight) L.push('พัสดุ ' + d.dims.w + '×' + d.dims.l + '×' + d.dims.h + ' ซม. · ' + d.weight + ' กรัม');
  L.push('รวม ' + d.total + ' ชิ้น · ' + bnpVarCount_(d) + ' SKU');
  if (d.brandSku) L.push('รหัสแบรนด์: ' + d.brandSku);
  return L;
}

/* ---------- ส่งคำขอลงสินค้าใหม่ ---------- */
function bnpCreate_(b) {
  const who = bstBrand_(b), brand = who.name;
  const ref = String(b.clientRef || '').slice(0, 64), cache = CacheService.getScriptCache();
  const res = webWithLock_(() => {
    const doneKey = ref ? 'bnp_' + bstNorm_(brand) + '_' + ref : '';
    if (doneKey && cache.get(doneKey)) return { duplicate: true, id: cache.get(doneKey) };
    const d = bnpClean_(b.product, brand, bnpUploaded_(brand));
    const { rows } = bstRows_(brand);
    if (rows.some(v => bstNorm_(v.name) === bstNorm_(d.name))) throw webErr_('BAD_NEW', 'มีสินค้าชื่อ "' + d.name + '" ในมีร่าแล้ว ถ้าจะเพิ่มสี/ไซซ์หรือสต็อก แก้ที่สินค้านั้นในแท็บสินค้าได้เลย หรือใช้ชื่ออื่นนะคะ');
    const dup = bstEditRows_().some(r => r.status === 'Pending' && bstNorm_(r.brand) === bstNorm_(brand) && bstNorm_(r.product) === bstNorm_(d.name));
    if (dup) throw webErr_('BAD_NEW', 'สินค้าชื่อนี้ส่งไปแล้ว กำลังรอทีม Mera ตรวจค่ะ');
    const sh = bstEditSheet_();
    const props = PropertiesService.getScriptProperties(), seq = Number(props.getProperty('bst_edit_seq') || 0) + 1;
    props.setProperty('bst_edit_seq', String(seq));
    const id = 'PE-' + String(seq).padStart(4, '0');
    const note = bnpTxt_(b.note, 300).replace(/\n+/g, ' ');
    const lines = bnpSummary_(d);
    const payload = Object.assign({ type: 'new', brand, product: d.name, note }, d);
    sh.appendRow([id, new Date(), brand, d.name, lines.join('\n') + (note ? '\nหมายเหตุ: ' + note : ''), 'Pending', '', '', '', '', JSON.stringify(payload)]);
    const sheetUrl = webSS_().getUrl() + '#gid=' + sh.getSheetId();
    const notified = bnpPush_(webProp_('ADMIN_GROUP_ID', ''), bnpAdminCard_(id, brand, d, note, sheetUrl),
      '🆕 แบรนด์ลงสินค้าใหม่ · ' + brand + '\n' + id + ' · ' + d.name + '\n\n' + lines.map(l => '• ' + l).join('\n') +
      (note ? '\n\nหมายเหตุจากแบรนด์: ' + note : '') +
      '\n\nยังไม่ขึ้นเว็บจนกว่าทีมจะอนุมัติ (ดูรูปได้จากลิงก์ใน Payload)\nอนุมัติ: แท็บ Product Edits → Status = Approved\nไม่ผ่าน: ใส่เหตุผลใน Admin Note แล้วเลือก Rejected\n' +
      sheetUrl);
    if (doneKey) cache.put(doneKey, id, 21600);
    return { duplicate: false, id, notified };
  });
  const out = bnpList_(brand);
  return { ok: true, requestId: res.id, duplicate: !!res.duplicate, notified: !!res.notified, requests: out };
}

/* ---------- รายการคำขอของแบรนด์ ---------- */
function bnpList_(brand) {
  const b = bstNorm_(brand), since = Date.now() - 30 * 864e5, out = [];
  bstEditRows_().forEach(r => {
    if (bstNorm_(r.brand) !== b || r.at < since || r.status === 'Superseded') return;
    let p = {}; try { p = JSON.parse(r.payload || '{}'); } catch (e) { return; }
    if (p.type !== 'new') return;
    const img = (p.colors && p.colors[0] && p.colors[0].photos[0]) || (p.commonPhotos || [])[0] || '';
    out.push({ id: r.id, name: r.product, at: r.at, status: r.status || 'Pending', note: r.note, decidedAt: r.decidedAt,
      img, total: p.total || 0, colors: (p.colors || []).map(c => c.name), price: p.price || 0 });
  });
  return out.sort((x, y) => y.at - x.at).slice(0, 30);
}
function bnpListView_(b) {
  const who = bstBrand_(b);
  return { ok: true, requests: bnpList_(who.name), occasions: BNP.OCCASIONS, sources: BNP.SOURCES, categories: BST.CATEGORIES,
    limits: { colors: BNP.MAX_COLORS, perColor: BNP.MAX_PER_COLOR, common: BNP.MAX_COMMON, qty: BNP.MAX_QTY } };
}

/* ---------- ทีมเลือก Approved (เรียกจาก bstApply_ ใน Web_BrandStock.gs) ---------- */
function bnpApply_(p) {
  const brand = p.brand, name = p.product, done = [];
  if (!webProp_('ADMIN_SHEET_ID', '')) throw new Error('ยังไม่มีชีต Mera Admin (ADMIN_SHEET_ID) สำหรับเก็บรูป');
  const db = webSS_().getSheetByName(BST.DB), { C, rows } = bstRows_(brand);
  if (rows.some(v => bstNorm_(v.name) === bstNorm_(name))) throw new Error('มีสินค้า ' + name + ' ใน Product Database แล้ว (อนุมัติซ้ำ?)');
  const heads = webHeads_(db), cBrandSku = heads.indexOf('Brand SKU');
  const skus = db.getLastRow() > 1 ? db.getRange(2, C.sku + 1, db.getLastRow() - 1, 1).getDisplayValues() : [];
  let max = 0; skus.forEach(r => { const m = String(r[0]).match(/^MRA(\d+)$/i); if (m) max = Math.max(max, Number(m[1])); });
  const price = Number(p.price), orig = Number(p.orig), now = new Date(), out = [];
  let i = 0;
  p.colors.forEach(c => c.sizes.forEach(s => {
    const row = new Array(heads.length).fill(''), put = (col, x) => { if (col >= 0) row[col] = x; };
    put(C.sku, 'MRA' + String(max + 1 + i++).padStart(3, '0')); put(C.brand, brand); put(C.name, name);
    put(C.size, s.size || '-'); put(C.color, c.name || '-'); put(C.stock, s.qty); put(C.orig, orig); put(C.price, price);
    put(C.pct, orig ? 1 - price / orig : ''); put(C.status, 'ACTIVE'); put(C.cat, p.category); put(C.sold, 0);
    put(C.inv, 'IN STOCK'); put(C.remain, s.qty); put(C.source, 'Mera Seller'); put(C.created, now);
    put(cBrandSku, p.brandSku || ''); put(C.img, c.photos.concat(p.commonPhotos || []).join(', '));
    s.sku = row[C.sku];
    out.push(row);
  }));
  db.getRange(db.getLastRow() + 1, 1, out.length, heads.length).setValues(out);
  done.push('SKU ' + out[0][C.sku] + (out.length > 1 ? '–' + out[out.length - 1][C.sku] : ''));

  // รูป: product = รูปที่ใช้ได้ทุกสี (ไม่มี → รูปแรกของแต่ละสี) · color = รูปของแต่ละสี
  const nk = admKey_(brand, name), im = admImgTab_(), stamp = 'Mera Seller (' + brand + ')';
  const common = (p.commonPhotos || []).slice();
  let prodImgs;
  if (p.colors.length === 1) prodImgs = p.colors[0].photos.concat(common);   // สีเดียว: รูปทั้งหมดเป็นชุดเดียว
  else { prodImgs = common.slice(); p.colors.forEach(c => { if (prodImgs.length < BNP.MAX_COMMON + p.colors.length) prodImgs.push(c.photos[0]); }); }
  prodImgs = prodImgs.concat(p.sizeChartPhotos || []).slice(0, ADM.IMG_MAX || 15);
  const imgRows = [['product', nk, prodImgs.join('\n'), now, stamp]];
  if (p.colors.length > 1)
    p.colors.forEach(c => imgRows.push(['color', nk + '|' + c.name, c.photos.join('\n'), now, stamp]));
  const n = im.getLastRow() - 1, old = n > 0 ? im.getRange(2, 1, n, 2).getValues() : [];
  imgRows.forEach(row => {
    let at = -1; old.forEach((r, k) => { if (String(r[0]).trim().toLowerCase() === row[0] && admNorm_(r[1]) === admNorm_(row[1])) at = k + 2; });
    if (at > 0) im.getRange(at, 1, 1, row.length).setValues([row]); else im.appendRow(row);
  });
  done.push('รูป ' + (common.length + p.colors.reduce((m, c) => m + c.photos.length, 0)) + (p.colors.length > 1 ? ' (แยกตามสี)' : ''));

  // รายละเอียด → Mera Admin › Product Details
  const noteParts = [];
  if (p.subType) noteParts.push('ประเภท: ' + p.subType);
  if ((p.occasions || []).length) noteParts.push('โอกาสใช้งาน: ' + p.occasions.join(', '));
  if ((p.sources || []).length) noteParts.push('ที่มาสินค้า: ' + p.sources.join(', '));
  if (p.links) noteParts.push('ลิงก์ช่องทางอื่น: ' + p.links);
  p.colors.forEach(c => { if (c.desc) noteParts.push(c.name + ': ' + c.desc); });
  if (p.weight) noteParts.push('พัสดุ: ' + p.dims.w + ' × ' + p.dims.l + ' × ' + p.dims.h + ' ซม. · ' + p.weight + ' กรัม');
  const det = { size: p.sizeChart || '', description: p.detail || '', material: p.material || '', note: noteParts.join('\n') };
  if (det.size || det.description || det.material || det.note || (p.style || []).length || p.fit || p.gender) {
    const t = admSheet_().getSheetByName(ADM.INFO_TAB);
    let th = webHeads_(t);
    ['Style', 'Size Group', 'Gender'].forEach(h => { if (th.indexOf(h) < 0) { t.getRange(1, th.length + 1).setValue(h); th = th.concat([h]); } });
    const ix = h => th.indexOf(h);
    const row = new Array(th.length).fill(''), put = (h, v) => { if (ix(h) >= 0) row[ix(h)] = v; };
    put('Brand', brand); put('Product Name', name); put('Size Chart', det.size); put('Description', det.description);
    put('Material', det.material); put('Note', det.note); put('Updated At', now);
    put('Style', (p.style || []).join(', ')); put('Size Group', p.fit || ''); put('Gender', p.gender || '');
    const m = t.getLastRow() - 1; let at = -1;
    if (m > 0) t.getRange(2, 1, m, 2).getValues().forEach((r, k) => { if (admKey_(r[0], r[1]) === nk) at = k + 2; });
    if (at > 0) t.getRange(at, 1, 1, row.length).setValues([row]); else t.appendRow(row);
    done.push('รายละเอียด');
  }
  CacheService.getScriptCache().remove(ADM.PUB_CACHE);
  SpreadsheetApp.flush();
  return 'ลงสินค้าแล้ว: ' + done.join(', ');
}

/* ---------- การ์ด LINE หน้าตาเดียวกับ Mera Automation (ใช้ตัวช่วยใน MeraFlexCards.gs) ---------- */
function bnpHasFlex_() {
  return typeof mera2FlexHeader_ === 'function' && typeof mera2FlexVariantRow_ === 'function' && typeof MERA2_FLEX_UI !== 'undefined';
}
// ส่งการ์ดก่อน ถ้าส่งไม่ได้ (เช่น การ์ดผิดรูปแบบ) ส่งข้อความธรรมดาแทน
function bnpPush_(to, flex, text) {
  const token = webProp_('LINE_CHANNEL_ACCESS_TOKEN', '');
  if (!to || !token) return false;
  if (flex) {
    try {
      const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ to: to, messages: [flex] }) });
      if (res.getResponseCode() === 200) return true;
      console.error('bnpPush_ flex ' + res.getResponseCode() + ' ' + res.getContentText());
    } catch (e) { console.error('bnpPush_ flex ' + e); }
  }
  return bstNotifyText_(to, text);
}
function bnpCard_(title, d, opt) {
  if (!bnpHasFlex_()) return null;
  const U = MERA2_FLEX_UI, o = opt || {}, rows = [mera2FlexVariantHeader_()];
  let total = 0, n = 0;
  d.colors.forEach(c => c.sizes.forEach(z => {
    total += Number(z.qty) || 0;
    if (n++ < 10) rows.push(mera2FlexVariantRow_(z.size && z.size !== '-' ? z.size : 'Free Size', c.name || 'ไม่ระบุสี', Number(z.qty) || 0, z.sku || ''));
  }));
  if (n > 10) rows.push({ type: 'text', text: 'และอีก ' + (n - 10) + ' รายการ', size: 'xxs', color: U.muted, margin: 'sm', wrap: true });
  if (typeof mera2FlexTotalRow_ === 'function') rows.push({ type: 'separator', margin: 'md', color: U.pink }, mera2FlexTotalRow_(total));
  const body = [
    { type: 'text', text: String(d.brand || ''), color: U.deepRed, size: 'xs', weight: 'bold', wrap: true },
    { type: 'text', text: String(d.name || ''), size: 'lg', weight: 'bold', wrap: true, color: U.dark }
  ];
  if (o.badge && typeof mera2FlexStatusBadge_ === 'function') body.unshift(mera2FlexStatusBadge_(o.badge[0], o.badge[1], o.badge[2]));
  if (d.category && typeof mera2FlexCategoryBadge_ === 'function') body.push(mera2FlexCategoryBadge_(d.category));
  if (typeof mera2FlexPriceRow_ === 'function') body.push(mera2FlexPriceRow_(d.price, d.orig));
  body.push({ type: 'separator', margin: 'lg', color: U.pink }, { type: 'box', layout: 'vertical', spacing: 'sm', margin: 'lg', contents: rows });
  const kv = (o.rows || []).filter(r => r && r[1]);
  if (kv.length) body.push({ type: 'separator', margin: 'lg', color: U.pink }, { type: 'box', layout: 'vertical', margin: 'md', contents: kv.map(r => mera2FlexKeyValueRow_(r[0], r[1])) });
  const footer = mera2FlexFooter_(o.footer || '');
  if (o.button) footer.contents.unshift({ type: 'button', style: 'primary', height: 'sm', color: U.deepRed, action: { type: 'uri', label: o.button[0].slice(0, 20), uri: o.button[1] } });
  const date = typeof mera2FlexFormatDate_ === 'function' ? mera2FlexFormatDate_(new Date(), 'dd/MM/yyyy') : Utilities.formatDate(new Date(), BST.TZ, 'dd/MM/yyyy');
  return { type: 'flex', altText: String(o.alt || (title + ' ' + d.brand + ' ' + d.name)).slice(0, 380), contents: {
    type: 'bubble', size: 'mega', header: mera2FlexHeader_(title, date),
    body: { type: 'box', layout: 'vertical', paddingAll: '18px', spacing: 'md', contents: body },
    footer: footer, styles: typeof mera2FlexStyles_ === 'function' ? mera2FlexStyles_() : undefined } };
}
function bnpCardData_(p) {
  return { brand: p.brand, name: p.product || p.name, category: p.category, price: p.price, orig: p.orig, colors: p.colors || [] };
}
function bnpPhotoCount_(p) {
  return (p.colors || []).reduce((m, c) => m + (c.photos || []).length, 0) + (p.commonPhotos || []).length + (p.sizeChartPhotos || []).length;
}
function bnpParcel_(p) {
  return p.weight && p.dims ? p.dims.w + '×' + p.dims.l + '×' + p.dims.h + ' ซม. · ' + p.weight + ' กรัม' : '';
}
// กลุ่มแอดมิน: มีคำขอลงสินค้าใหม่
function bnpAdminCard_(id, brand, d, note, sheetUrl) {
  if (!bnpHasFlex_()) return null;
  const p = Object.assign({ brand: brand, product: d.name }, d);
  return bnpCard_('NEW REQUEST · ' + id, bnpCardData_(p), {
    alt: '🆕 แบรนด์ลงสินค้าใหม่ · ' + brand + ' · ' + d.name,
    badge: ['รอตรวจ', MERA2_FLEX_UI.orangeBg, MERA2_FLEX_UI.orangeText],
    rows: [['แนว', [p.fit, (p.style || []).join(', '), p.gender].filter(Boolean).join(' · ')], ['รูป', bnpPhotoCount_(p) + ' รูป'], ['พัสดุ', bnpParcel_(p)], ['หมายเหตุ', note]],
    button: ['เปิด Product Edits', sheetUrl],
    footer: 'ยังไม่ขึ้นเว็บจนกว่าทีมจะอนุมัติ · อนุมัติ: Status = Approved · ไม่ผ่าน: ใส่เหตุผลใน Admin Note แล้วเลือก Rejected'
  });
}
// กลุ่มแบรนด์: ผลตรวจ (เรียกจาก bstDecide_ เมื่อ Payload.type = new)
function bnpNotifyBrand_(p, status, note, id) {
  const to = bstBrandGroup_(p.brand), ok = status === 'Approved';
  const text = ok
    ? '✅ ทีม Mera อนุมัติสินค้าใหม่แล้ว\n' + id + ' · ' + p.product + (note ? '\n\nจากทีม Mera: ' + note : '') + '\n\nขึ้นหน้าเว็บภายใน 10 นาทีค่ะ'
    : '❌ สินค้าใหม่ยังไม่ผ่าน\n' + id + ' · ' + p.product + '\n\nเหตุผล: ' + (note || '-') + '\n\nแก้ไขแล้วส่งใหม่ได้ในหน้า Mera Seller ค่ะ';
  const card = bnpHasFlex_() ? bnpCard_(ok ? 'NEW INVENTORY' : 'ยังไม่ผ่าน · ' + id, bnpCardData_(p), ok
    ? { alt: 'NEW INVENTORY: ' + p.brand + ' ' + p.product, badge: ['อนุมัติแล้ว', MERA2_FLEX_UI.greenBg, MERA2_FLEX_UI.greenText], rows: [['จากทีม Mera', note]], footer: 'ขึ้นหน้าเว็บภายใน 10 นาที' }
    : { alt: '❌ สินค้าใหม่ยังไม่ผ่าน · ' + p.product, badge: ['ยังไม่ผ่าน', MERA2_FLEX_UI.redBg, MERA2_FLEX_UI.redText], rows: [['เหตุผล', note || '-']], footer: 'แก้ไขแล้วส่งใหม่ได้ในหน้า Mera Seller' }) : null;
  return bnpPush_(to, card, text);
}

/* ---------- ทดสอบในหน้า Apps Script (Run) ---------- */
// Run เพื่อให้ LINE ตรวจรูปแบบการ์ดจริง (ไม่ส่งข้อความเข้ากลุ่ม)
function bnpCardTest() {
  if (!bnpHasFlex_()) return console.log('⚠️ ไม่พบตัวช่วยการ์ดใน MeraFlexCards.gs → จะส่งเป็นข้อความธรรมดา');
  const d = { name: 'ตัวอย่าง Mini Tote', category: 'กระเป๋า', price: 590, orig: 1290, weight: 450, dims: { w: 30, l: 25, h: 10 }, commonPhotos: [], sizeChartPhotos: [],
    colors: [{ name: 'ครีม', photos: ['a', 'b'], sizes: [{ size: 'S', qty: 3, sku: 'MRA001' }, { size: 'M', qty: 5, sku: 'MRA002' }] }, { name: 'ดำ', photos: ['c'], sizes: [{ size: '-', qty: 2, sku: 'MRA003' }] }] };
  const p = Object.assign({ brand: 'Manitui', product: d.name }, d);
  const cards = {
    admin: bnpAdminCard_('PE-TEST', 'Manitui', d, 'ทดสอบ', webSS_().getUrl()),
    approved: bnpCard_('NEW INVENTORY', bnpCardData_(p), { badge: ['อนุมัติแล้ว', MERA2_FLEX_UI.greenBg, MERA2_FLEX_UI.greenText], rows: [['จากทีม Mera', 'ทดสอบ']], footer: 'ขึ้นหน้าเว็บภายใน 10 นาที' }),
    rejected: bnpCard_('ยังไม่ผ่าน · PE-TEST', bnpCardData_(p), { badge: ['ยังไม่ผ่าน', MERA2_FLEX_UI.redBg, MERA2_FLEX_UI.redText], rows: [['เหตุผล', 'รูปไม่ชัด']], footer: 'แก้ไขแล้วส่งใหม่ได้ในหน้า Mera Seller' })
  };
  const token = webProp_('LINE_CHANNEL_ACCESS_TOKEN', '');
  Object.keys(cards).forEach(k => {
    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/validate/push', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ messages: [cards[k]] }) });
    console.log(k + ': ' + (res.getResponseCode() === 200 ? 'ผ่าน ✓' : res.getResponseCode() + ' ' + res.getContentText()));
  });
}

function bnpStatus() {
  console.log('Web_BrandNew พร้อม · ' + [typeof bstApply_ === 'function' ? 'bstApply_ ✓' : 'ไม่พบ bstApply_', typeof admFolder_ === 'function' ? 'admFolder_ ✓' : 'ไม่พบ admFolder_'].join(' · '));
  const src = String(bstApply_); console.log(/p\.type === 'new'/.test(src) ? 'bstApply_ เรียก bnpApply_ แล้ว ✓' : '⚠️ ยังไม่ได้ใส่บรรทัด if (p && p.type === \'new\') return bnpApply_(p); ใน bstApply_');
}
