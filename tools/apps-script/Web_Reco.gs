/**
 * Mera — เรียงสินค้าตามความชอบของลูกค้า (Reco) + ป้ายแท็กสินค้า
 * ------------------------------------------------------------
 * วางเป็นไฟล์ใหม่ในโปรเจกต์ Apps Script "Inventory + GB" (โปรเจกต์เดียวกับ Web_Order.gs) · ไม่ต้องแก้ไฟล์อื่น
 * ไฟล์นี้ต่อตัวเองเข้ากับ webRoute_ ของ Web_Order.gs ให้อัตโนมัติ (ต้องอยู่ใต้ Web_Order.gs ในรายการไฟล์ · ไฟล์ใหม่อยู่ล่างสุดอยู่แล้ว)
 * ถ้าเคยเพิ่มบรรทัด webRecoRoute_ ใน Web_Order.gs เองแล้วก็ไม่เป็นไร ทำงานเหมือนกัน
 *
 * ครั้งแรก: เลือกฟังก์ชัน recoSetup แล้วกด Run (สร้าง Trigger คำนวณทุกชั่วโมง + เพิ่มคอลัมน์ป้ายใน Product Details)
 * แล้ว Deploy → Manage deployments → Edit → New version (ห้ามกด New deployment)
 *
 * สิ่งที่ไฟล์นี้ทำ
 *  - reco        (LINE)    ส่งข้อมูลความชอบของลูกค้าคนนี้ให้หน้าเว็บ ใช้เรียงสินค้า
 *                          prefs = หมวด/งบ/ไซซ์ ที่ตอบใน LINE OA (แท็บ Members)
 *                          items = สินค้าที่เคยดู/กดซื้อ/จอง/ซื้อ/ตอบดีลใน LINE พร้อมแต้ม (ค่าลบ = ไม่ชอบ)
 *  - recoPrefsSave (LINE) บันทึกคำตอบความชอบตอนสมัครบนเว็บ (หมวด/งบ/ไซซ์ ถ้ายังไม่เคยตอบใน LINE OA + สไตล์/โอกาส/ทรง) ลงแท็บ Members
 *  - recoPublic  (สาธารณะ) สินค้ายอดนิยม (ไม่นับบัญชีทีมงาน) + ป้ายสไตล์/ทรง/โอกาสใช้งาน + รูปตารางไซซ์ (Size Chart Image = ลำดับรูป) จากแท็บ Product Details
 *  หน้าเว็บเป็นคนคิดคะแนนและเรียงเอง (ข้อมูลสินค้าอยู่ที่หน้าเว็บแล้ว) ไฟล์นี้แค่สรุปพฤติกรรม
 *
 * อ่านข้อมูลจาก (อ่านอย่างเดียว ไม่แก้ชีตลูกค้า)
 *  1) Members (Mera_Group_Buy_KPI_Tracker_v3)        หมวด / งบ / ไซซ์ / Customer ID
 *  2) Activity (Mera Customers)                        การกดบนเว็บ Catalog
 *  3) Web Orders (Mera Inventory)                      การซื้อจริงบนเว็บ
 *  4) Activity_Log + Campaigns (KPI Tracker)           การตอบดีลใน LINE (สนใจ / จอง / มัดจำ / Not my style / ข้ามการ์ด)
 *  คำนวณทุกชั่วโมง (Trigger recoRebuild) เก็บไว้ใน Cache · ลูกค้าเปิดเว็บแล้วได้ข้อมูลทันที ไม่ต้องรออ่านชีต
 *
 * Script Properties (ไม่ต้องตั้งก็ได้ ใช้ค่าในไฟล์นี้)
 *  RECO_KPI_SHEET_ID        ID ชีต KPI Tracker
 *  RECO_CUSTOMERS_SHEET_ID  ID ชีต Mera Customers
 *  RECO_TEAM_IDS            LINE User ID ทีมงาน คั่นด้วย , (ไม่นับในสินค้ายอดนิยม)
 */

const RECO = {
  KPI_SHEET_ID: '1GtC2svH0nGe8c3pn6Hijg3kdpBqCToSH6pbzB0BXeQM',
  CUSTOMERS_SHEET_ID: '1IC8boSx27eafq-dhamYtlV_PFfADj03BbVhleeCLtzo',
  // Vivy, Palm, Mochi, Kimlai (K.)
  TEAM_IDS: ['U35a68d93dd9062f2c91e3077afe78202', 'U31d3be8c7356954db51a893de8f32dbb',
    'U295104ebbb66b0c316cf526c3a1974c9', 'Uf0d6948b879f9450271e73c2aa04510c'],
  // แต้มต่อการกระทำ (ค่าลบ = ไม่ชอบ)
  W: {
    'ดูสินค้า': 1, 'ดูดีล': 1, 'กดซื้อเลย': 3, 'กดจองดีล': 4, 'กดสั่งผ่าน LINE': 4,
    order: 8,
    'Interested': 3, 'Joined': 5, 'Deposit Paid': 6, 'Balance Paid': 6,
    notMyStyle: -5, skipped: -1,
  },
  HALF_LIFE_DAYS: 30,   // แต้มเก่าครึ่งลงทุก 30 วัน
  POPULAR_DAYS: 60,     // สินค้ายอดนิยม = 60 วันล่าสุด
  MAX_ITEMS: 60,        // ส่งให้หน้าเว็บสูงสุดกี่รายการต่อคน
  CACHE_TTL: 21600,     // 6 ชม. (Trigger ทำใหม่ทุกชั่วโมง)
  TAG_COLS: ['Occasion', 'Style', 'Size Group', 'Size Chart Image'],
  // คำถามความชอบ (หน้าเว็บถามครั้งแรกตอนสมัคร) · 3 ข้อแรก = ข้อเดียวกับ waiting list ใน LINE OA (ถามเฉพาะคนที่ยังไม่ได้ตอบ)
  Q: {
    categories: ['เสื้อ', 'กระโปรง', 'กางเกง', 'กระเป๋า', 'รองเท้า', 'เครื่องประดับ'],
    budgets: ['<300', '300-500', '501-700', '701+'],
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL+'],
    styles: ['มินิมอล / เบสิก', 'เกาหลี', 'ญี่ปุ่น', 'Y2K', 'สตรีท', 'วินเทจ / เรโทร', 'สวีท / น่ารัก', 'เรียบหรู', 'โบฮีเมียน / ทะเล', 'สปอร์ตี้', 'ร็อค / กรันจ์'],
    occasions: ['ทำงาน', 'เที่ยว', 'ใส่ทุกวัน', 'ออกงาน'],
    fits: ['พอดีตัว', 'หลวมสบาย / Oversize', 'ได้หมด'],
  },
  PREF_COLS: ['Style Pref', 'Occasion Pref', 'Fit Pref', 'Taste Answered At'],
};

// ต่อเข้ากับ webRoute_ ของ Web_Order.gs อัตโนมัติ: คำสั่ง reco / recoPublic มาที่ไฟล์นี้ · คำสั่งอื่นไปที่เดิม
(function recoHook_() {
  if (typeof webRoute_ !== 'function' || webRoute_.__reco) return;
  const orig = webRoute_;
  const wrapped = function (b) { const r = webRecoRoute_(b); return r || orig(b); };
  wrapped.__reco = true;
  webRoute_ = wrapped;   // eslint-disable-line no-func-assign
})();

function webRecoRoute_(b) {
  switch (b && b.action) {
    case 'reco': return recoApi_(b);
    case 'recoPublic': return recoPublicApi_();
    case 'recoPrefsSave': return recoPrefsSaveApi_(b);
    default: return null;
  }
}

/* ---------------- API ---------------- */

function recoApi_(b) {
  const who = webAuth_(b);   // Web_Order.gs
  const cache = CacheService.getScriptCache();
  let prof = null;
  const hit = cache.get('reco_u_' + who.userId);
  if (hit) { try { prof = JSON.parse(hit); } catch (e) { prof = null; } }
  if (!prof) {
    // Cache หาย (เพิ่ง Deploy / ยังไม่เคยคำนวณ) → คำนวณทั้งหมดใหม่ครั้งเดียว
    if (!cache.get('reco_built')) { try { recoRebuild(); } catch (err) { console.warn('recoRebuild', err); } }
    const again = cache.get('reco_u_' + who.userId);
    prof = again ? JSON.parse(again) : { items: [], bought: [] };
  }
  return { ok: true, v: 1, prefs: recoPrefsOf_(who.userId), items: prof.items || [], bought: prof.bought || [], questions: RECO.Q };
}

function recoPublicApi_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('reco_pub');
  if (hit) return JSON.parse(hit);
  try { recoRebuild(); } catch (err) { console.warn('recoRebuild', err); }
  const again = cache.get('reco_pub');
  return again ? JSON.parse(again) : { ok: true, v: 1, popular: [], tags: {} };
}

/** หมวด / งบ / ไซซ์ ล่าสุดจาก Members (อ่านสด ลูกค้าเพิ่งตอบก็เห็นทันที) */
function recoPrefsOf_(uid) {
  const m = recoMembers_().find(r => r['LINE User ID'] === uid);
  if (!m) return { categories: [], budget: '', size: '', styles: [], occasions: [], fit: '', answered: { line: false, taste: false } };
  const list = v => String(v || '').split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
  const rawCat = String(m['Category'] || '').trim();
  // งบต่อชิ้นยังว่าง → ใช้ "งบแฟชั่นต่อเดือน" จากคำถามสมาชิกแทน (แปลงเป็นช่วงงบต่อชิ้น)
  const MONTHLY = { 'ต่ำกว่า 500': '<300', '500–1,000': '300-500', '1,001–3,000': '501-700', '3,000+': '701+' };
  const ownBudget = String(m['Budget (฿)'] || '').trim();
  const monthly = MONTHLY[String(m['Monthly Fashion Budget'] || '').trim()] || '';
  // อาชีพ → ใบ้โอกาสที่ใส่ (น้ำหนักเบากว่าคำตอบตรง) · ใช้เฉพาะเมื่อยังไม่ได้ตอบ "ใส่ไปไหน"
  const OCC_HINT = { 'พนักงานบริษัท': ['ทำงาน'], 'เจ้าของธุรกิจ': ['ทำงาน'], 'นักเรียน / นักศึกษา': ['ใส่ทุกวัน', 'เที่ยว'], 'Freelance': ['ใส่ทุกวัน'] };
  const occHint = OCC_HINT[String(m['Occupation'] || '').trim()] || [];
  return {
    categories: list(rawCat).filter(s => s !== 'ทุกหมวด'), budget: ownBudget || monthly, budgetSrc: ownBudget ? 'line' : (monthly ? 'monthly' : ''),
    occHint: occHint, size: String(m['Size'] || '').trim().replace(/^-$/, ''),
    styles: list(m['Style Pref']), occasions: list(m['Occasion Pref']), fit: String(m['Fit Pref'] || '').trim(),
    // line = ตอบ waiting list ใน LINE OA แล้ว (หมวด + งบ + ไซซ์) · taste = ตอบคำถามความชอบบนเว็บแล้ว
    answered: { line: !!(rawCat && m['Budget (฿)'] && String(m['Size'] || '').trim()), taste: !!m['Taste Answered At'] },
  };
}

/** บันทึกคำตอบความชอบจากหน้าเว็บ → แท็บ Members (แถวของลูกค้าคนนี้)
 *  หมวด/งบ/ไซซ์: เขียนเฉพาะช่องที่ยังว่าง (ไม่ทับคำตอบใน LINE OA) · สไตล์/โอกาส/ทรง: คอลัมน์ใหม่ (สร้างให้เองถ้ายังไม่มี) */
function recoPrefsSaveApi_(b) {
  const who = webAuth_(b);
  const a = b.answers || {}, Q = RECO.Q;
  const pick = (v, opts, max) => (Array.isArray(v) ? v : String(v || '').split(/\s*,\s*/)).map(x => String(x).trim()).filter(x => opts.indexOf(x) >= 0).slice(0, max || 20);
  const one = (v, opts) => opts.indexOf(String(v || '').trim()) >= 0 ? String(v).trim() : '';
  const out = {};
  const cats = String(a.categories) === 'ทุกหมวด' || (Array.isArray(a.categories) && a.categories.indexOf('ทุกหมวด') >= 0) ? ['ทุกหมวด'] : pick(a.categories, Q.categories);
  if (cats.length) out['Category'] = cats.join(', ');
  if (one(a.budget, Q.budgets)) out['Budget (฿)'] = one(a.budget, Q.budgets);
  if (one(a.size, Q.sizes) || a.size === '-') out['Size'] = a.size === '-' ? '-' : one(a.size, Q.sizes);
  const st = pick(a.styles, Q.styles, 3), oc = pick(a.occasions, Q.occasions), ft = one(a.fit, Q.fits);
  if (st.length) out['Style Pref'] = st.join(', ');
  if (oc.length) out['Occasion Pref'] = oc.join(', ');
  if (ft) out['Fit Pref'] = ft;
  out['Taste Answered At'] = new Date();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.openById(recoProp_('RECO_KPI_SHEET_ID', RECO.KPI_SHEET_ID)).getSheetByName('Members');
    const HR = 4;
    let heads = sh.getRange(HR, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const need = Object.keys(out).filter(h => heads.indexOf(h) < 0);
    if (need.length) {
      if (sh.getMaxColumns() < heads.length + need.length) sh.insertColumnsAfter(sh.getMaxColumns(), heads.length + need.length - sh.getMaxColumns());
      sh.getRange(HR, heads.length + 1, 1, need.length).setValues([need]);
      heads = heads.concat(need);
    }
    const uc = heads.indexOf('LINE User ID') + 1;
    if (!uc || sh.getLastRow() <= HR) throw webErr_('NOT_MEMBER', 'ยังไม่พบข้อมูลสมาชิก กรุณาสมัครสมาชิกก่อน');
    const ids = sh.getRange(HR + 1, uc, sh.getLastRow() - HR, 1).getValues();
    let row = 0; ids.forEach((x, i) => { if (!row && String(x[0]).trim() === who.userId) row = HR + 1 + i; });
    if (!row) throw webErr_('NOT_MEMBER', 'ยังไม่พบข้อมูลสมาชิก กรุณาสมัครสมาชิกก่อน');
    const cur = sh.getRange(row, 1, 1, heads.length).getValues()[0];
    Object.keys(out).forEach(h => {
      const c = heads.indexOf(h);
      if (['Category', 'Budget (฿)', 'Size'].indexOf(h) >= 0 && String(cur[c] || '').trim()) return;   // มีคำตอบจาก LINE OA แล้ว ไม่ทับ
      sh.getRange(row, c + 1).setValue(out[h]);
    });
  } finally { lock.releaseLock(); }
  recoMembers_.cache = null;
  return { ok: true, prefs: recoPrefsOf_(who.userId) };
}

/* ---------------- คำนวณ (Trigger ทุกชั่วโมง) ---------------- */

function recoRebuild() {
  const now = Date.now();
  const decay = t => t ? Math.pow(0.5, Math.max(0, now - t) / (RECO.HALF_LIFE_DAYS * 864e5)) : 0.5;
  const per = {};            // uid → { 'brand|name': { b, n, w } }
  const bought = {};         // uid → { key: [brand, name] }
  const pop = {};            // key → { b, n, w }
  const team = recoTeamIds_();
  const add = (uid, brand, name, w, t) => {
    brand = String(brand || '').trim(); name = String(name || '').trim();
    if (!uid || !name || !w) return;
    const k = recoKey_(brand, name), d = w * decay(t);
    const u = per[uid] = per[uid] || {};
    (u[k] = u[k] || { b: brand, n: name, w: 0 }).w += d;
    if (w > 0 && team.indexOf(uid) < 0 && (!t || now - t < RECO.POPULAR_DAYS * 864e5)) (pop[k] = pop[k] || { b: brand, n: name, w: 0 }).w += w;
  };

  // 1) การกดบนเว็บ Catalog (Mera Customers › Activity)
  try {
    const sh = SpreadsheetApp.openById(recoProp_('RECO_CUSTOMERS_SHEET_ID', RECO.CUSTOMERS_SHEET_ID)).getSheetByName('Activity');
    recoRows_(sh, 1).forEach(r => {
      const w = RECO.W[String(r['Event'] || '').trim()];
      if (w) add(String(r['LINE User ID'] || '').trim(), r['Brand'], r['Product'], w, recoTime_(r['Time']));
    });
  } catch (err) { console.warn('reco: อ่าน Activity ไม่ได้', err); }

  // 2) ซื้อจริงบนเว็บ (Web Orders)
  try {
    webOrders_().rows.forEach(r => {
      if (String(r['Status']) === 'Cancelled') return;
      const uid = String(r['LINE User ID'] || '').trim(), t = recoTime_(r['Created At']);
      webItemsOf_(r).forEach(it => {
        add(uid, it.brand, it.name, RECO.W.order, t);
        const k = recoKey_(it.brand, it.name);
        (bought[uid] = bought[uid] || {})[k] = [String(it.brand || ''), String(it.name || '')];
      });
    });
  } catch (err) { console.warn('reco: อ่าน Web Orders ไม่ได้', err); }

  // 3) การตอบดีลใน LINE (Activity_Log → Campaigns → Product Database)
  try {
    const kpi = SpreadsheetApp.openById(recoProp_('RECO_KPI_SHEET_ID', RECO.KPI_SHEET_ID));
    const uidOf = {};
    recoMembers_().forEach(m => { if (m['Customer ID']) uidOf[String(m['Customer ID']).trim()] = String(m['LINE User ID'] || '').trim(); });
    const sku = recoSkuMap_();
    const camp = {};
    recoRows_(kpi.getSheetByName('Campaigns'), 4).forEach(c => {
      const first = String(c['SKU'] || '').split(/[,\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean)[0];
      const p = sku[first];
      if (c['Campaign ID']) camp[String(c['Campaign ID']).trim()] = p || { b: String(c['Brand'] || ''), n: '' };
    });
    recoRows_(kpi.getSheetByName('Activity_Log'), 4).forEach(r => {
      const uid = uidOf[String(r['Customer ID'] || '').trim()];
      const p = camp[String(r['Campaign ID'] || '').trim()];
      if (!uid || !p || !p.n) return;
      const ev = String(r['Event Type'] || '').trim(), msg = String(r['Message Type'] || '').trim();
      let w = RECO.W[ev] || 0;
      if (ev === 'Not Interested' && /style/i.test(String(r['Drop Reason'] || ''))) w = RECO.W.notMyStyle;
      if (msg === 'deal_card_skipped') w = RECO.W.skipped;
      if (w) add(uid, p.b, p.n, w, recoTime_(r['Timestamp']));
    });
  } catch (err) { console.warn('reco: อ่าน Activity_Log ไม่ได้', err); }

  // เก็บลง Cache
  const cache = CacheService.getScriptCache(), put = {};
  const round = x => Math.round(x * 100) / 100;
  Object.keys(per).forEach(uid => {
    const items = Object.keys(per[uid]).map(k => per[uid][k]).filter(x => Math.abs(x.w) >= 0.05)
      .sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).slice(0, RECO.MAX_ITEMS).map(x => [x.b, x.n, round(x.w)]);
    const bl = bought[uid] ? Object.keys(bought[uid]).map(k => bought[uid][k]) : [];
    put['reco_u_' + uid] = JSON.stringify({ items, bought: bl });
  });
  const popular = Object.keys(pop).map(k => pop[k]).sort((a, b) => b.w - a.w).slice(0, 40).map(x => [x.b, x.n, round(x.w)]);
  put['reco_pub'] = JSON.stringify({ ok: true, v: 1, popular, tags: recoTags_(), at: now });
  put['reco_built'] = String(now);
  const keys = Object.keys(put);
  for (let i = 0; i < keys.length; i += 50) {
    const part = {}; keys.slice(i, i + 50).forEach(k => { part[k] = put[k]; });
    cache.putAll(part, RECO.CACHE_TTL);
  }
  console.log('reco: ' + Object.keys(per).length + ' คน · ยอดนิยม ' + popular.length + ' รายการ');
  return Object.keys(per).length;
}

/** ป้ายจากแท็บ Product Details (Mera Admin): คอลัมน์ Occasion / Style / Size Group + บรรทัด "โอกาสใช้งาน:" ใน Note */
function recoTags_() {
  const out = {};
  try {
    if (typeof admSheet_ !== 'function') return out;
    const t = admSheet_().getSheetByName((typeof ADM !== 'undefined' && ADM.INFO_TAB) || 'Product Details');
    recoRows_(t, 1).forEach(r => {
      const brand = String(r['Brand'] || '').trim(), name = String(r['Product Name'] || '').trim();
      if (!brand || !name) return;
      const split = v => String(v || '').split(/\s*[,\n]\s*/).map(s => s.trim()).filter(s => s && !/^[-–—]$/.test(s));
      const noteOcc = (String(r['Note'] || '').match(/^โอกาสใช้งาน:\s*(.+)$/m) || [])[1];
      const x = { occ: split(r['Occasion']).concat(split(noteOcc)), style: split(r['Style']), fit: split(r['Size Group']), szimg: split(r['Size Chart Image']).slice(0, 1) };
      Object.keys(x).forEach(k => { x[k] = x[k].filter((v, i, a) => a.indexOf(v) === i); if (!x[k].length) delete x[k]; });
      if (x.szimg) x.szimg = parseInt(x.szimg[0], 10) || undefined; if (!x.szimg) delete x.szimg;
      if (Object.keys(x).length) out[recoKey_(brand, name)] = x;
    });
  } catch (err) { console.warn('reco: อ่าน Product Details ไม่ได้', err); }
  return out;
}

/* ---------------- ติดตั้ง ---------------- */

function recoSetup() {
  const msg = [];
  const step = (name, fn) => { try { fn(); } catch (err) { msg.push('⚠️ ' + name + ': ' + (err && err.message || err)); } };
  step('สร้าง Trigger', () => {
    const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'recoRebuild');
    if (!has) ScriptApp.newTrigger('recoRebuild').timeBased().everyHours(1).create();
    msg.push((has ? '✅ มี' : '✅ สร้าง') + ' Trigger recoRebuild (ทุกชั่วโมง)');
  });
  step('เพิ่มคอลัมน์ป้ายใน Product Details (ชีต Mera Admin) — บัญชีที่กด Run ต้องมีสิทธิ์แก้ไขชีตนี้', () => {
    const t = admSheet_().getSheetByName((typeof ADM !== 'undefined' && ADM.INFO_TAB) || 'Product Details');
    const heads = webHeads_(t);
    const add = RECO.TAG_COLS.filter(h => heads.indexOf(h) < 0);
    if (add.length) { const rg = t.getRange(1, heads.length + 1, 1, add.length); rg.setValues([add]); rg.setFontWeight('bold'); }
    msg.push('✅ คอลัมน์ป้ายใน Product Details: ' + RECO.TAG_COLS.join(', ') + (add.length ? ' (เพิ่มใหม่ ' + add.join(', ') + ')' : ''));
  });
  step('คำนวณรอบแรก', () => { const n = recoRebuild(); msg.push('✅ คำนวณรอบแรกแล้ว: ลูกค้าที่มีข้อมูล ' + n + ' คน'); });
  step('เชื่อมกับหน้าเว็บ', () => {
    const hooked = typeof webRoute_ === 'function' && (webRoute_.__reco || (webRoute_({ action: 'recoPublic' }) || {}).v);
    msg.push(hooked ? '✅ เชื่อมกับหน้าเว็บแล้ว (reco / recoPublic)' : '⚠️ ยังเชื่อมกับ Web_Order.gs ไม่ได้ · ลากไฟล์ Web_Reco ให้อยู่ใต้ Web_Order.gs แล้ว Run อีกครั้ง');
  });
  msg.push('', 'ขั้นสุดท้าย: Deploy → Manage deployments → Edit → Version: New version → Deploy');
  console.log(msg.join('\n'));
  try { SpreadsheetApp.getUi().alert(msg.join('\n')); } catch (e) { /* รันจาก editor */ }
}

/** ทดสอบ: ดูข้อมูลที่หน้าเว็บจะได้ของ LINE User ID หนึ่งคน (แก้ ID แล้วกด Run) */
function recoTest() {
  const uid = 'U35a68d93dd9062f2c91e3077afe78202';
  recoRebuild();
  const hit = CacheService.getScriptCache().get('reco_u_' + uid);
  console.log(JSON.stringify({ prefs: recoPrefsOf_(uid), profile: hit ? JSON.parse(hit) : null }, null, 1));
  console.log(JSON.stringify(recoPublicApi_()).slice(0, 3000));
}

/* ---------------- ตัวช่วย ---------------- */

function recoKey_(brand, name) { return [brand, name].map(v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')).join('|'); }
function recoProp_(k, def) { const v = PropertiesService.getScriptProperties().getProperty(k); return v ? v : def; }
function recoTeamIds_() {
  const v = PropertiesService.getScriptProperties().getProperty('RECO_TEAM_IDS');
  return v ? v.split(',').map(s => s.trim()).filter(Boolean) : RECO.TEAM_IDS;
}
function recoTime_(v) {
  if (!v) return 0;
  if (v instanceof Date) return v.getTime();
  const s = String(v).trim();
  // ข้อความวันที่ a/b/ปี: ตัวไหนเกิน 12 คือวัน · ถ้าเดาไม่ได้ใช้ เดือน/วัน (แบบชีต Web Orders)
  const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000; if (y > 2500) y -= 543;
    const a = +m[1], b = +m[2], dayFirst = a > 12 && b <= 12;
    return new Date(y, (dayFirst ? b : a) - 1, dayFirst ? a : b, +(m[4] || 0), +(m[5] || 0)).getTime();
  }
  const t = new Date(s).getTime();
  return isNaN(t) ? 0 : t;
}
/** อ่านแท็บเป็นแถว { หัวคอลัมน์: ค่า } · headRow = แถวหัวตาราง (KPI Tracker = 4) */
function recoRows_(sh, headRow) {
  if (!sh || sh.getLastRow() <= headRow) return [];
  const vals = sh.getRange(headRow, 1, sh.getLastRow() - headRow + 1, sh.getLastColumn()).getValues();
  const h = vals[0].map(x => String(x).trim());
  return vals.slice(1).map(v => { const o = {}; h.forEach((k, i) => { if (k && !(k in o)) o[k] = v[i]; }); return o; });
}
function recoMembers_() {
  if (recoMembers_.cache) return recoMembers_.cache;
  let rows = [];
  try { if (typeof gbTable_ === 'function') rows = gbTable_('members').rows; } catch (err) { rows = []; }
  if (!rows.length) {
    try { rows = recoRows_(SpreadsheetApp.openById(recoProp_('RECO_KPI_SHEET_ID', RECO.KPI_SHEET_ID)).getSheetByName('Members'), 4); }
    catch (err) { console.warn('reco: อ่าน Members ไม่ได้', err); }
  }
  return (recoMembers_.cache = rows);
}
/** SKU → { b: แบรนด์, n: ชื่อสินค้า } จาก Product Database (แถวที่เว้นชื่อไว้ = ใช้ชื่อจากแถวบน) */
function recoSkuMap_() {
  const out = {};
  const sh = webSS_().getSheetByName((typeof MERA2 !== 'undefined' && MERA2.products) || 'Product Database');
  let b = '', n = '';
  recoRows_(sh, 1).forEach(r => {
    if (String(r['Brand'] || '').trim()) b = String(r['Brand']).trim();
    if (String(r['Product Name'] || '').trim()) n = String(r['Product Name']).trim();
    const s = String(r['SKU'] || '').trim().toUpperCase();
    if (s) out[s] = { b, n };
  });
  return out;
}
