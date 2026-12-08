/**
 * Mera Dashboard — ตัวเลขสำหรับหน้า dash.html (26 พ.ย. 2026)
 * ---------------------------------------------------------------------------
 * วางเป็นไฟล์ใหม่ในโปรเจกต์ Apps Script "Inventory + GB" (โปรเจกต์เดียวกับ Web_Order.gs / Web_Admin.gs)
 * แก้ไฟล์เดิมแค่ 1 บรรทัด: ในฟังก์ชัน webRoute_(b) ของ Web_Order.gs ใส่บรรทัดนี้ต่อจากบรรทัด webAdminRoute_
 *
 *     const dash = webDashRoute_(b); if (dash) return dash;
 *
 * เข้าได้เฉพาะทีมมีร่า: ใช้ token เดียวกับหน้าแอดมิน (adminAuth ด้วย ADMIN_PASSWORD หรือ LINE ที่อยู่ใน ADMIN_LINE_IDS)
 *
 * อ่านอย่างเดียว ไม่แก้แท็บเดิม:
 *   KPI Tracker  · Traffic           คนเข้าเว็บ (visit), กดแอด OA (view ที่ Product / Deal = "Add LINE OA"), ที่มา/แคมเปญ
 *                · Activity_Log      แอด OA (Member Signup · welcome), ตอบ waiting list (Member Signup · profile_complete / Waitlist Joined),
 *                                    สมัคร Mera Member (Member Profile Complete), มัดจำ Group Buy (Deposit Paid)
 *   Mera Inventory · Web Orders     ออเดอร์เว็บ (ไม่นับ Cancelled / Slip Rejected)
 * เขียนแท็บใหม่ 1 แท็บ:
 *   KPI Tracker  · OA Daily          สถิติเพื่อน LINE OA รายวันจาก LINE (เพื่อนทั้งหมด / บล็อก) · dashOaSync เติมให้ทุกเช้า
 *
 * ติดตั้ง: วางไฟล์ → Save → เลือกฟังก์ชัน dashSetup → Run (สร้างแท็บ OA Daily, ดึงสถิติย้อนหลัง, ตั้ง trigger)
 *          → Deploy → Manage deployments → ✏️ → Version: New version → Deploy (ห้าม New deployment)
 *
 * เพิ่ม 9 ธ.ค. 2026 (แจ้งเตือน + ทราฟฟิกรายสินค้า/แบรนด์) · วางทับไฟล์เดิมทั้งไฟล์ แล้ว Run dashSetup อีกครั้ง
 *   adminDash ตอบเพิ่ม 2 ส่วน (ใช้ช่วงวันที่เดียวกัน):
 *     products  คนดูสินค้า/แบรนด์ = Traffic เหตุการณ์ view (Product / Deal + Brand) · ขายได้ = Web Orders (Items JSON → SKU → Product Database)
 *     alerts    รออนุมัติ = Product Edits (Status ว่าง/Pending) · สต็อก = Stock Log ในช่วงที่เลือก (ใช้ของใน Web_BrandStock.gs)
 *   LINE (อ่านอย่างเดียว ไม่แก้ชีต · ปิดได้ใน Web Settings ใส่ FALSE):
 *     dashMorning      ทุกวัน 9 โมง: ดึงสถิติ OA (เดิม) + สรุปเมื่อวานเข้ากลุ่มแอดมิน          ← Web Settings "Dash Daily LINE"
 *     dashBrandWeekly  ทุกวันจันทร์ 10 โมง: สรุปสัปดาห์ก่อนให้กลุ่มแบรนด์ (เฉพาะแบรนด์ที่มีคนดู) ← "Dash Brand Weekly"
 *     dashBrandDay1    ทุกชั่วโมง: สินค้าใหม่ที่อนุมัติครบ 24 ชม. → บอกแบรนด์ว่ามีคนดู/ขายเท่าไร  ← "Dash Brand Day1"
 *   ลองดูข้อความก่อนส่งจริง: Run dashPreview (แสดงใน Execution log ไม่ส่ง LINE)
 */
var DASH = {
  KPI_ID: '1GtC2svH0nGe8c3pn6Hijg3kdpBqCToSH6pbzB0BXeQM',
  HEADER_ROW: 4,
  TZ: 'Asia/Bangkok',
  OA_TAB: 'OA Daily',
  OA_COLS: ['Date', 'Followers (รวมที่เคยแอด)', 'Blocks (รวม)', 'Friends (เพื่อนตอนนี้)', 'New Adds', 'New Blocks', 'Targeted Reaches', 'Fetched At'],
  OA_FROM: '2026-09-01',          // วันแรกที่ดึงสถิติย้อนหลัง
  MIN_DATE: '2026-09-01',         // เลือกวันที่ในหน้าแดชบอร์ดได้ตั้งแต่วันนี้
  MAX_DAYS: 180,
  CACHE_SEC: 300,
  OA_CLICK: 'Add LINE OA',
  ADMIN_PAGE: 'https://meraofficial.co/dash.html',
  DAY1_KEY: 'dash_day1_sent',
  MAX_PRODUCTS: 60,
  MAX_STOCK_ALERTS: 40,
};

function webDashRoute_(b) {
  if (!b || b.action !== 'adminDash') return null;
  admRequire_(b);                                     // ไม่มี token / หมดอายุ → ADMIN_AUTH
  return dashGet_(String(b.from || ''), String(b.to || ''), b.fresh === true);
}

/* ============================== คำนวณ ============================== */
function dashGet_(from, to, fresh) {
  var today = dashDay_(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(to) || to > today) to = today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) from = dashAdd_(to, -6);
  if (from > to) { var t = from; from = to; to = t; }
  if (from < DASH.MIN_DATE) from = DASH.MIN_DATE;
  var n = dashDiff_(from, to) + 1;
  if (n > DASH.MAX_DAYS) throw webErr_('BAD_RANGE', 'เลือกได้สูงสุด ' + DASH.MAX_DAYS + ' วัน');

  var key = 'dash_' + from + '_' + to, cache = CacheService.getScriptCache();
  if (!fresh) { var hit = cache.get(key); if (hit) return JSON.parse(hit); }

  var prevTo = dashAdd_(from, -1), prevFrom = dashAdd_(from, -n);
  var chartFrom = n < 7 ? dashAdd_(to, -6) : from;   // เลือกช่วงสั้น กราฟยังโชว์ 7 วัน
  var lo = prevFrom < chartFrom ? prevFrom : chartFrom;

  var kpi = SpreadsheetApp.openById(DASH.KPI_ID);
  var tr = dashTraffic_(kpi, lo, to);
  var act = dashActivity_(kpi, lo, to);
  var cat = dashCatalog_();
  var ord = dashOrders_(lo, to, cat);
  var oa = dashOaRead_(kpi);

  // รายวันสำหรับกราฟ
  var days = [];
  for (var d = chartFrom; d <= to; d = dashAdd_(d, 1)) {
    var tv = tr.byDay[d] || {}, av = act.byDay[d] || {}, ov = ord.byDay[d] || {}, od = oa.byDay[d];
    days.push({
      d: d,
      visitors: tv.v ? Object.keys(tv.v).length : 0,
      oaClicks: tv.c || 0,
      oaAdds: av.add || 0,
      waitlist: av.wl ? Object.keys(av.wl).length : 0,
      members: av.mem ? Object.keys(av.mem).length : 0,
      orders: ov.n || 0,
      sales: ov.s || 0,
      deposits: av.dep || 0,
      blocks: od ? od.newBlocks : null,
    });
  }

  var out = {
    ok: true,
    from: from, to: to, prevFrom: prevFrom, prevTo: prevTo, days: days, today: today, minDate: DASH.MIN_DATE,
    totals: dashTotals_(tr, act, ord, from, to),
    prev: prevFrom >= DASH.MIN_DATE ? dashTotals_(tr, act, ord, prevFrom, prevTo) : null,
    oa: dashOaSummary_(oa, from, to),
    sources: dashSources_(tr, from, to),
    campaigns: tr.campStart,
    products: dashProducts_(tr, ord, cat, from, to, prevFrom >= DASH.MIN_DATE ? [prevFrom, prevTo] : null),
    alerts: dashAlerts_(from, to),
    updatedAt: new Date().getTime(),
  };
  try { cache.put(key, JSON.stringify(out), DASH.CACHE_SEC); } catch (e) {}
  return out;
}

function dashTotals_(tr, act, ord, a, b) {
  var vis = {}, clicks = 0, adds = 0, wl = {}, mem = {}, orders = 0, sales = 0, dep = 0;
  for (var d = a; d <= b; d = dashAdd_(d, 1)) {
    var tv = tr.byDay[d], av = act.byDay[d], ov = ord.byDay[d];
    if (tv) { Object.keys(tv.v || {}).forEach(function (k) { vis[k] = 1; }); clicks += tv.c || 0; }
    if (av) {
      adds += av.add || 0; dep += av.dep || 0;
      Object.keys(av.wl || {}).forEach(function (k) { wl[k] = 1; });
      Object.keys(av.mem || {}).forEach(function (k) { mem[k] = 1; });
    }
    if (ov) { orders += ov.n || 0; sales += ov.s || 0; }
  }
  return { visitors: Object.keys(vis).length, oaClicks: clicks, oaAdds: adds, waitlist: Object.keys(wl).length,
    members: Object.keys(mem).length, orders: orders, sales: sales, deposits: dep };
}

/** Traffic: คนเข้าเว็บรายวัน (Visitor ID ไม่ซ้ำ), กดแอด OA, ที่มา × แคมเปญ */
function dashTraffic_(ss, lo, hi) {
  var out = { byDay: {}, rows: [], campStart: [], pv: [] };
  var sh = ss.getSheetByName('Traffic'); if (!sh) return out;
  var v = dashRows_(sh, DASH.HEADER_ROW); if (!v) return out;
  var h = v.head, I = { t: h.indexOf('Time'), e: h.indexOf('Event'), s: h.indexOf('Source'), c: h.indexOf('Campaign'),
    vid: h.indexOf('Visitor ID'), p: h.indexOf('Product / Deal'), o: h.indexOf('Order ID'), tot: h.indexOf('Order Total (฿)'), br: h.indexOf('Brand') };
  var first = {};
  v.rows.forEach(function (r) {
    var day = dashDay_(r[I.t]); if (!day) return;
    var ev = String(r[I.e] || ''), camp = String(r[I.c] || '').trim();
    if (camp && (!first[camp] || day < first[camp])) first[camp] = day;
    if (day < lo || day > hi) return;
    var vid = String(r[I.vid] || ''); if (/^test-/.test(vid)) return;
    var src = String(r[I.s] || 'direct').trim() || 'direct';
    var b = out.byDay[day] || (out.byDay[day] = { v: {}, c: 0 });
    var row = { d: day, src: src, camp: camp, vid: vid, visit: 0, click: 0, order: 0, total: 0 };
    if (ev === 'visit') { b.v[vid] = 1; row.visit = 1; }
    else if (ev === 'view' && String(r[I.p] || '') === DASH.OA_CLICK) { b.c++; row.click = 1; }
    else if (ev === 'view') {
      // ดูสินค้า/ดีล (track.js ส่งชื่อสินค้า + ชื่อแบรนด์ตามที่โชว์บนเว็บ)
      var pn = String(r[I.p] || '').trim(), bn = I.br >= 0 ? String(r[I.br] || '').trim() : '';
      if (pn) out.pv.push({ d: day, t: r[I.t] instanceof Date ? r[I.t].getTime() : 0, brand: bn, name: pn, vid: vid, src: src });
      return;
    }
    else if (ev === 'order') { row.order = 1; row.total = Number(r[I.tot]) || 0; }
    else return;
    out.rows.push(row);
  });
  out.campStart = Object.keys(first).map(function (k) { return { name: k, start: first[k] }; })
    .sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  return out;
}

function dashSources_(tr, a, b) {
  var g = {};
  tr.rows.forEach(function (r) {
    if (r.d < a || r.d > b) return;
    var k = r.src + '|' + r.camp, x = g[k] || (g[k] = { src: r.src, camp: r.camp, v: {}, clicks: 0, orders: 0, sales: 0 });
    if (r.visit) x.v[r.vid] = 1;
    x.clicks += r.click; x.orders += r.order; x.sales += r.total;
  });
  return Object.keys(g).map(function (k) {
    var x = g[k];
    return { src: x.src, camp: x.camp, visitors: Object.keys(x.v).length, oaClicks: x.clicks, orders: x.orders, sales: x.sales };
  }).sort(function (x, y) { return y.visitors - x.visitors || y.orders - x.orders; }).slice(0, 30);
}

/** Activity_Log: แอด OA, waiting list, สมาชิก, มัดจำ Group Buy */
function dashActivity_(ss, lo, hi) {
  var out = { byDay: {} };
  var sh = ss.getSheetByName('Activity_Log'); if (!sh) return out;
  var v = dashRows_(sh, DASH.HEADER_ROW); if (!v) return out;
  var h = v.head, I = { t: h.indexOf('Timestamp'), id: h.indexOf('Customer ID'), ev: h.indexOf('Event Type'), mt: h.indexOf('Message Type'), c: h.indexOf('Campaign ID') };
  v.rows.forEach(function (r) {
    var day = dashDay_(r[I.t]); if (!day || day < lo || day > hi) return;
    if (/^TEST/i.test(String(r[I.c] || ''))) return;
    var ev = String(r[I.ev] || ''), mt = String(r[I.mt] || ''), who = String(r[I.id] || '') || ('row' + Math.random());
    var b = out.byDay[day] || (out.byDay[day] = { add: 0, wl: {}, mem: {}, dep: 0 });
    if (ev === 'Member Signup' && mt === 'welcome') b.add++;
    else if ((ev === 'Member Signup' && mt === 'profile_complete') || ev === 'Waitlist Joined') b.wl[who] = 1;
    else if (ev === 'Member Profile Complete') b.mem[who] = 1;
    else if (ev === 'Deposit Paid') b.dep++;
  });
  return out;
}

/** Web Orders (Mera Inventory): ออเดอร์และยอดขายตามวันที่สร้าง */
function dashOrders_(lo, hi, cat) {
  var out = { byDay: {}, items: [] };
  var sh = webSS_().getSheetByName('Web Orders'); if (!sh) return out;
  var v = dashRows_(sh, 1); if (!v) return out;
  var h = v.head, I = { t: h.indexOf('Created At'), s: h.indexOf('Status'), tot: h.indexOf('Total'), id: h.indexOf('Order ID'),
    json: h.indexOf('Items JSON'), sku: h.indexOf('SKU'), qty: h.indexOf('Qty'), unit: h.indexOf('Unit Price') };
  v.rows.forEach(function (r) {
    if (!String(r[I.id] || '')) return;
    var st = String(r[I.s] || '');
    if (/cancel|reject|error/i.test(st)) return;
    var day = dashDay_(r[I.t]); if (!day || day < lo || day > hi) return;
    var b = out.byDay[day] || (out.byDay[day] = { n: 0, s: 0 });
    b.n++; b.s += Number(r[I.tot]) || 0;
    if (!cat) return;
    // ชิ้นที่ขายต่อ SKU → ชื่อสินค้า/แบรนด์จาก Product Database
    var items = null;
    if (I.json >= 0 && String(r[I.json] || '').trim()) { try { items = JSON.parse(r[I.json]); } catch (e) { items = null; } }
    if (!Array.isArray(items)) items = I.sku >= 0 ? [{ sku: r[I.sku], qty: I.qty >= 0 ? r[I.qty] : 1, unit: I.unit >= 0 ? r[I.unit] : 0 }] : [];
    var at = r[I.t] instanceof Date ? r[I.t].getTime() : 0;
    items.forEach(function (it) {
      var sku = String(it && it.sku || '').trim().toUpperCase(), p = cat.bySku[sku]; if (!p) return;
      var q = Math.max(0, Math.floor(dashNum_(it.qty))), unit = dashNum_(it.unit) || p.price;
      if (q) out.items.push({ d: day, t: at, sku: sku, brand: p.brand, name: p.name, color: p.color, qty: q, amount: unit * q, order: String(r[I.id]) });
    });
  });
  return out;
}

/** Product Database: SKU → แบรนด์/ชื่อ/สี/ราคา · ชื่อสินค้าที่ขึ้นเว็บอยู่ (Product Status = Active) ต่อแบรนด์ */
function dashCatalog_() {
  var out = { bySku: {}, live: {}, names: {} };
  var sh = webSS_().getSheetByName('Product Database'); if (!sh) return out;
  var v = dashRows_(sh, 1); if (!v) return out;
  var h = v.head, I = { sku: h.indexOf('SKU'), b: h.indexOf('Brand'), n: h.indexOf('Product Name'), c: h.indexOf('Color'),
    p: h.indexOf('Sale Price'), st: h.indexOf('Product Status') };
  if (I.sku < 0 || I.b < 0 || I.n < 0) return out;
  v.rows.forEach(function (r) {
    var sku = String(r[I.sku] || '').trim().toUpperCase(); if (!/^MRA\d+$/.test(sku)) return;
    var st = I.st >= 0 ? String(r[I.st] || '').trim() : 'Active'; if (!st) return;     // แถวเก่าไม่มีสถานะ
    var brand = String(r[I.b] || '').trim(), name = String(r[I.n] || '').trim(); if (!brand || !name) return;
    out.bySku[sku] = { brand: brand, name: name, color: I.c >= 0 ? String(r[I.c] || '').trim() : '', price: I.p >= 0 ? dashNum_(r[I.p]) : 0 };
    var k = dashKey_(brand, name);
    out.names[k] = { brand: brand, name: name };
    if (/^active$/i.test(st)) { var lb = out.live[dashNorm_(brand)] || (out.live[dashNorm_(brand)] = {}); lb[dashNorm_(name)] = 1; }
  });
  return out;
}

/* ============================== คนดูสินค้า × ขายได้ ============================== */
/** รวมคนดู (Traffic view) กับชิ้นที่ขาย (Web Orders) ต่อสินค้าและต่อแบรนด์ ในช่วง a..b */
function dashProducts_(tr, ord, cat, a, b, prev) {
  var P = {}, B = {}, people = {}, views = 0, sold = 0, amount = 0;
  var brandName = {};
  Object.keys(cat.names).forEach(function (k) { brandName[dashNorm_(cat.names[k].brand)] = cat.names[k].brand; });
  function brandOf(raw) {
    var bk = dashNorm_(raw) || '—';
    var b = B[bk] || (B[bk] = { brand: brandName[bk] || raw || '—', views: 0, v: {}, sold: 0, amount: 0, src: {}, products: {} });
    return b;
  }
  function prodOf(brand, name) {
    var k = dashKey_(brand, name), known = cat.names[k];
    return P[k] || (P[k] = { brand: known ? known.brand : (brand || '—'), name: known ? known.name : name, views: 0, v: {}, sold: 0, amount: 0, src: {}, colors: {} });
  }
  tr.pv.forEach(function (x) {
    if (x.d < a || x.d > b) return;
    var p = prodOf(x.brand, x.name), br = brandOf(x.brand);
    p.views++; p.v[x.vid] = 1; p.src[x.src] = (p.src[x.src] || 0) + 1;
    br.views++; br.v[x.vid] = 1; br.src[x.src] = (br.src[x.src] || 0) + 1; br.products[dashNorm_(x.name)] = 1;
    views++; people[x.vid] = 1;
  });
  (ord.items || []).forEach(function (x) {
    if (x.d < a || x.d > b) return;
    var p = prodOf(x.brand, x.name), br = brandOf(x.brand);
    p.sold += x.qty; p.amount += x.amount; if (x.color) p.colors[x.color] = (p.colors[x.color] || 0) + x.qty;
    br.sold += x.qty; br.amount += x.amount;
    sold += x.qty; amount += x.amount;
  });
  function top(src, n) {
    var tot = 0; Object.keys(src).forEach(function (k) { tot += src[k]; });
    return Object.keys(src).sort(function (x, y) { return src[y] - src[x]; }).slice(0, n || 1)
      .map(function (k) { return { name: k, pct: tot ? Math.round(src[k] / tot * 100) : 0 }; });
  }
  var items = Object.keys(P).map(function (k) {
    var p = P[k];
    return { brand: p.brand, name: p.name, views: p.views, people: Object.keys(p.v).length, sold: p.sold, amount: Math.round(p.amount),
      sources: top(p.src, 3), colors: p.colors };
  }).sort(function (x, y) { return y.views - x.views || y.sold - x.sold; });
  // จำนวนสินค้าที่ขึ้นเว็บ (Active) และที่มีคนดู
  var liveTotal = 0, liveViewed = 0;
  Object.keys(cat.live).forEach(function (bk) {
    Object.keys(cat.live[bk]).forEach(function (nk) {
      liveTotal++;
      var p = P[bk + '|' + nk]; if (p && p.views) liveViewed++;
    });
  });
  // แบรนด์ที่มีสินค้าบนเว็บแต่ยังไม่มีใครดู ก็ให้มีแถว
  Object.keys(cat.live).forEach(function (bk) { if (!B[bk]) brandOf(brandName[bk] || bk); });
  var prevViews = {};
  if (prev) tr.pv.forEach(function (x) { if (x.d >= prev[0] && x.d <= prev[1]) { var bk = dashNorm_(x.brand) || '—'; prevViews[bk] = (prevViews[bk] || 0) + 1; } });
  var brands = Object.keys(B).map(function (bk) {
    var x = B[bk];
    return { brand: x.brand, live: Object.keys(cat.live[bk] || {}).length, viewedProducts: Object.keys(x.products).length,
      views: x.views, people: Object.keys(x.v).length, sold: x.sold, amount: Math.round(x.amount), sources: top(x.src, 3),
      prevViews: prev ? (prevViews[bk] || 0) : null };
  }).sort(function (x, y) { return y.views - x.views || y.sold - x.sold; });
  return {
    totals: { views: views, people: Object.keys(people).length, sold: sold, amount: Math.round(amount), live: liveTotal, liveViewed: liveViewed },
    items: items.slice(0, DASH.MAX_PRODUCTS), more: Math.max(0, items.length - DASH.MAX_PRODUCTS), brands: brands,
  };
}
/** สินค้าที่คนดูเยอะแต่ซื้อน้อยสุด (คนดู ≥ minPeople) · ไม่มี = null */
function dashLowConv_(items, minPeople) {
  var best = null;
  items.forEach(function (p) {
    if (p.people < (minPeople || 20)) return;
    var r = p.sold / p.people;
    if (!best || r < best.r || (r === best.r && p.people > best.p.people)) best = { p: p, r: r };
  });
  return best ? best.p : null;
}

/* ============================== แจ้งเตือนจากแบรนด์ ============================== */
/** รออนุมัติ (Product Edits) + สต็อกที่แบรนด์แก้ในช่วง a..b (Stock Log) */
function dashAlerts_(a, b) {
  var out = { pending: [], stock: [], ready: false, sheetUrl: '' };
  if (typeof bstEditRows_ !== 'function') return out;        // ยังไม่มี Web_BrandStock.gs
  try {
    var ss = webSS_(); out.sheetUrl = ss.getUrl(); out.ready = true;
    var eSh = ss.getSheetByName(BST.EDITS), now = Date.now();
    if (eSh) bstEditRows_().forEach(function (r) {
      if (r.status && r.status !== 'Pending') return;
      var p = {}; try { p = JSON.parse(r.payload || '{}'); } catch (e) {}
      var lines = String(r.changes || '').split('\n').map(function (s) { return s.trim(); }).filter(String);
      out.pending.push({ id: r.id, kind: p.type === 'new' ? 'new' : 'edit', brand: r.brand, product: r.product,
        detail: lines.slice(0, 3).join(' · '), at: r.at, waitH: r.at ? Math.floor((now - r.at) / 36e5) : null,
        link: out.sheetUrl + '#gid=' + eSh.getSheetId() + '&range=A' + r.row });
    });
    out.pending.sort(function (x, y) { return x.at - y.at; });   // รอนานสุดขึ้นก่อน
    var lSh = ss.getSheetByName(BST.LOG);
    if (lSh && lSh.getLastRow() > 1) {
      var heads = lSh.getRange(1, 1, 1, lSh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
      var ix = function (n) { return heads.indexOf(n); };
      var C = { t: ix('Time'), b: ix('Brand'), sku: ix('SKU'), p: ix('Product'), c: ix('Color'), s: ix('Size'), bf: ix('Before'), ch: ix('Change'),
        af: ix('After'), ra: ix('Remaining After'), n: ix('Note') };
      var rows = lSh.getRange(2, 1, lSh.getLastRow() - 1, heads.length).getValues();
      for (var i = rows.length - 1; i >= 0 && out.stock.length < DASH.MAX_STOCK_ALERTS; i--) {
        var r = rows[i], day = dashDay_(r[C.t]); if (!day) continue;
        if (day > b) continue; if (day < a) break;               // Stock Log เรียงตามเวลา
        var ch = dashNum_(r[C.ch]), ra = C.ra >= 0 && String(r[C.ra]) !== '' ? dashNum_(r[C.ra]) : null;
        out.stock.push({ kind: ch < 0 && ra !== null && ra <= 0 ? 'oos' : 'stock', at: r[C.t] instanceof Date ? r[C.t].getTime() : 0, d: day,
          brand: String(r[C.b] || ''), sku: String(r[C.sku] || ''), product: String(r[C.p] || ''),
          variant: [r[C.c], r[C.s]].map(function (x) { return String(x || '').trim(); }).filter(function (x) { return x && x !== '-'; }).join(' / '),
          change: ch, remainAfter: ra, note: C.n >= 0 ? String(r[C.n] || '') : '',
          link: out.sheetUrl + '#gid=' + lSh.getSheetId() + '&range=A' + (i + 2) });
      }
    }
  } catch (e) { console.warn('dashAlerts_ ' + e); out.error = String(e.message || e); }
  return out;
}

/* ============================== เพื่อน LINE OA (สถิติจาก LINE) ============================== */
function dashOaRead_(ss) {
  var out = { byDay: {}, list: [] };
  var sh = ss.getSheetByName(DASH.OA_TAB); if (!sh) return out;
  var v = dashRows_(sh, DASH.HEADER_ROW); if (!v) return out;
  v.rows.forEach(function (r) {
    var d = dashDay_(r[0]); if (!d || r[1] === '' || r[1] === null) return;
    var x = { d: d, followers: Number(r[1]) || 0, blocks: Number(r[2]) || 0, friends: Number(r[3]) || 0,
      newAdds: r[4] === '' ? null : Number(r[4]), newBlocks: r[5] === '' ? null : Number(r[5]) };
    out.byDay[d] = x; out.list.push(x);
  });
  out.list.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  return out;
}

function dashOaSummary_(oa, from, to) {
  if (!oa.list.length) return { ready: false };
  var last = null, before = null;
  oa.list.forEach(function (x) { if (x.d <= to) last = x; if (x.d < from) before = x; });
  if (!last) return { ready: false };
  var latest = oa.list[oa.list.length - 1];
  return {
    ready: true,
    friends: latest.friends, asOf: latest.d,
    blocks: before ? last.blocks - before.blocks : null,
    statAdds: before ? last.followers - before.followers : null,
    rangeEnd: last.d,
  };
}

/** ดึงสถิติเพื่อน LINE OA รายวันที่ยังไม่มี (ถึงเมื่อวาน) · trigger ทุกเช้า */
function dashOaSync() {
  var token = String(webProp_('LINE_CHANNEL_ACCESS_TOKEN', ''));
  if (!token) throw new Error('ไม่พบ LINE_CHANNEL_ACCESS_TOKEN ใน Script Properties');
  var ss = SpreadsheetApp.openById(DASH.KPI_ID), sh = dashOaSheet_(ss);
  var have = dashOaRead_(ss).byDay, yesterday = dashAdd_(dashDay_(new Date()), -1);
  var start = DASH.OA_FROM, rows = [], got = 0, prev = null;
  for (var d = start; d <= yesterday; d = dashAdd_(d, 1)) {
    if (have[d]) { prev = have[d]; continue; }
    if (got >= 120) break;                                // รอบละไม่เกิน 120 วัน
    var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/insight/followers?date=' + d.replace(/-/g, ''), {
      headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
    });
    got++;
    if (r.getResponseCode() === 429) { console.warn('LINE จำกัดจำนวนครั้ง หยุดไว้ก่อน ดึงต่อรอบหน้า (' + d + ')'); break; }
    if (r.getResponseCode() !== 200) { console.warn('OA ' + d + ' ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); continue; }
    Utilities.sleep(400);                                 // กัน LINE จำกัดจำนวนครั้ง
    var j = JSON.parse(r.getContentText());
    if (j.status !== 'ready' || j.followers == null) continue;   // ยังไม่พร้อม (LINE อัปเดตช้า) → ลองใหม่รอบหน้า
    var x = { d: d, followers: Number(j.followers) || 0, blocks: Number(j.blocks) || 0 };
    x.friends = x.followers - x.blocks;
    var p = prev && dashAdd_(prev.d, 1) === d ? prev : null;
    rows.push([d, x.followers, x.blocks, x.friends, p ? x.followers - p.followers : '', p ? x.blocks - p.blocks : '',
      j.targetedReaches == null ? '' : Number(j.targetedReaches), new Date()]);
    prev = x;
  }
  if (rows.length) {
    var at = dashLastRow_(sh, DASH.HEADER_ROW) + 1;
    if (at + rows.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 200);
    sh.getRange(at, 1, rows.length, DASH.OA_COLS.length).setValues(rows);
    var n = dashLastRow_(sh, DASH.HEADER_ROW) - DASH.HEADER_ROW;
    if (n > 1) sh.getRange(DASH.HEADER_ROW + 1, 1, n, DASH.OA_COLS.length).sort(1);
  }
  console.log('OA Daily: เพิ่ม ' + rows.length + ' วัน');
  return rows.length;
}

function dashOaSheet_(ss) {
  var sh = ss.getSheetByName(DASH.OA_TAB);
  if (!sh) {
    sh = ss.insertSheet(DASH.OA_TAB);
    sh.getRange(2, 1).setValue('LINE OA Friends — รายวัน');
    sh.getRange(3, 1).setValue('Script "dashOaSync" ดึงจากสถิติ LINE ทุกเช้า (ข้อมูลถึงเมื่อวาน) — ห้ามแก้ด้วยมือ');
    sh.getRange(DASH.HEADER_ROW, 1, 1, DASH.OA_COLS.length).setValues([DASH.OA_COLS]).setFontWeight('bold');
    sh.setFrozenRows(DASH.HEADER_ROW);
    sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}

/* ============================== สรุปทาง LINE ============================== */
var DASH_DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
var DASH_TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function dashThDate_(day, dow) {
  var p = day.split('-').map(Number), w = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  return (dow ? DASH_DOW[w] + ' ' : '') + p[2] + ' ' + DASH_TH_MON[p[1] - 1];
}
function dashFmt_(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
function dashPct_(cur, prev) {
  if (prev == null) return '';
  if (!prev) return cur ? ' (ใหม่)' : '';
  var p = Math.round((cur - prev) / prev * 100);
  return ' (' + (p > 0 ? '+' : '') + p + '%)';
}
function dashWait_(h) { return h == null ? '' : h < 1 ? 'ไม่ถึง 1 ชม.' : h < 24 ? h + ' ชม.' : Math.floor(h / 24) + ' วัน' + (h % 24 ? ' ' + (h % 24) + ' ชม.' : ''); }
function dashSetting_(name) { return typeof bstSettings_ === 'function' ? bstOn_(bstSettings_()[name], true) : true; }

/** ข้อความสรุปเมื่อวาน (หรือวันที่ส่งมา) สำหรับกลุ่มแอดมิน */
function dashDailyText_(day) {
  var y = day || dashAdd_(dashDay_(new Date()), -1);
  var r = dashGet_(y, y, true), T = r.totals, P = r.prev || {};
  var oa = dashOaRead_(SpreadsheetApp.openById(DASH.KPI_ID)).byDay[y];
  var L = ['📊 สรุปเมื่อวาน · ' + dashThDate_(y, true), ''];
  L.push('👀 คนเข้าเว็บ ' + dashFmt_(T.visitors) + ' คน' + dashPct_(T.visitors, r.prev ? P.visitors : null));
  L.push('🛍 ดูสินค้า ' + dashFmt_(r.products.totals.views) + ' ครั้ง · ' + dashFmt_(r.products.totals.people) + ' คน');
  var oaLine = '💬 กดแอด OA ' + dashFmt_(T.oaClicks) + ' · แอดจริง ' + dashFmt_(T.oaAdds);
  if (oa && oa.newBlocks != null) oaLine += ' · บล็อก ' + dashFmt_(oa.newBlocks);
  L.push(oaLine);
  L.push('🧾 ออเดอร์ ' + dashFmt_(T.orders) + (T.orders ? ' · ' + dashFmt_(T.sales) + ' บาท' : ''));
  // ที่มา (รวมทุกแคมเปญ)
  var src = {};
  r.sources.forEach(function (s) { src[s.src] = (src[s.src] || 0) + s.visitors; });
  var srcTop = Object.keys(src).filter(function (k) { return src[k]; }).sort(function (a, b) { return src[b] - src[a]; }).slice(0, 4);
  if (srcTop.length) {
    L.push('', 'มาจากไหน');
    for (var i = 0; i < srcTop.length; i += 2) L.push('• ' + srcTop.slice(i, i + 2).map(function (k) { return k + ' ' + dashFmt_(src[k]); }).join(' · '));
  }
  var top = r.products.items.filter(function (p) { return p.views; }).slice(0, 3);
  if (top.length) {
    L.push('', 'สินค้าคนดูมากสุด');
    top.forEach(function (p, i) { L.push((i + 1) + '. ' + p.name + ' · ' + p.brand, '    ' + dashFmt_(p.views) + ' ครั้ง · ขาย ' + p.sold); });
  }
  var A = r.alerts;
  if (A.pending.length) {
    L.push('', '⏳ รอทีมอนุมัติ ' + A.pending.length + ' รายการ');
    A.pending.slice(0, 5).forEach(function (p) {
      L.push('• ' + p.id + ' ' + p.brand + ' · ' + (p.kind === 'new' ? 'ลงสินค้าใหม่' : 'แก้ข้อมูล') + ' ' + p.product + ' (รอ ' + dashWait_(p.waitH) + ')');
    });
    if (A.pending.length > 5) L.push('• และอีก ' + (A.pending.length - 5) + ' รายการ');
  }
  var oos = A.stock.filter(function (s) { return s.kind === 'oos'; });
  if (oos.length) {
    L.push('', '⚠️ ของหมดเมื่อวาน ' + oos.length + ' SKU');
    oos.slice(0, 5).forEach(function (s) { L.push('• ' + s.product + (s.variant ? ' · ' + s.variant : '') + ' (' + s.brand + ')'); });
  }
  L.push('', 'ดูทั้งหมด: ' + DASH.ADMIN_PAGE);
  return L.join('\n').slice(0, 4900);
}

/** ทุกเช้า 9 โมง: ดึงสถิติ OA (เดิม) แล้วส่งสรุปเมื่อวานเข้ากลุ่มแอดมิน */
function dashMorning() {
  try { dashOaSync(); } catch (e) { console.warn('dashOaSync ' + e.message); }
  if (!dashSetting_('Dash Daily LINE')) { console.log('ปิดสรุปรายวันไว้ (Web Settings › Dash Daily LINE)'); return; }
  var text = dashDailyText_();
  var sent = bstNotifyText_(webProp_('ADMIN_GROUP_ID', ''), text);
  console.log((sent ? 'ส่งแล้ว\n' : 'ส่งไม่สำเร็จ\n') + text);
}

/** สรุปสัปดาห์ของแบรนด์ (จันทร์–อาทิตย์ ที่ผ่านมา) · ไม่มีคนดูและไม่มีขาย = null */
function dashBrandWeekText_(brand, r, portalUrl) {
  var bk = dashNorm_(brand), B = null;
  r.products.brands.forEach(function (x) { if (dashNorm_(x.brand) === bk) B = x; });
  if (!B || (!B.views && !B.sold)) return null;
  var items = r.products.items.filter(function (p) { return dashNorm_(p.brand) === bk; });
  var L = ['📊 สรุปสัปดาห์ของ ' + B.brand, dashThDate_(r.from) + ' – ' + dashThDate_(r.to), ''];
  L.push('👀 คนดูสินค้า ' + dashFmt_(B.views) + ' ครั้ง · ' + dashFmt_(B.people) + ' คน');
  if (B.prevViews) L.push('     ' + dashPct_(B.views, B.prevViews).trim().replace(/^\(|\)$/g, '') + ' จากสัปดาห์ก่อน');
  L.push('🛍 ขายได้ ' + dashFmt_(B.sold) + ' ชิ้น' + (B.sold ? ' · ' + dashFmt_(B.amount) + ' บาท' : ''));
  var top = items.filter(function (p) { return p.views || p.sold; }).slice(0, 3);
  if (top.length) {
    L.push('', 'สินค้าคนดูมากสุด');
    top.forEach(function (p, i) { L.push((i + 1) + '. ' + p.name + ' · ' + dashFmt_(p.views) + ' ครั้ง · ขาย ' + p.sold); });
  }
  if (B.sources.length) L.push('', 'คนดูมาจาก', B.sources.map(function (s) { return s.name + ' ' + s.pct + '%'; }).join(' · '));
  var low = dashLowConv_(items, 20), avg = B.people ? B.sold / B.people : 0;
  if (low && low.sold / low.people < avg) L.push('', '💡 ' + low.name + ' มีคนดู ' + dashFmt_(low.people) + ' คน แต่ขายได้ ' + low.sold + ' ชิ้น', 'ลองเพิ่มรูปหรือปรับราคาได้ใน Mera Seller');
  if (portalUrl) L.push('', 'ดูสต็อกและแก้สินค้า: ' + portalUrl);
  L.push('ทีมมีร่า');
  return L.join('\n').slice(0, 4900);
}
/** แบรนด์ที่มีกลุ่ม LINE (Brand Master: Active, LINE Group ID) */
function dashBrandGroups_() {
  var sh = webSS_().getSheetByName('Brand Master'); if (!sh || sh.getLastRow() < 2) return [];
  var heads = webHeads_(sh), ix = function (n) { return heads.indexOf(n); };
  var cN = ix('Brand Name'), cG = ix('LINE Group ID'), cA = ix('Active'), cK = ix('Portal Key');
  if (cN < 0 || cG < 0) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, heads.length).getValues().filter(function (r) {
    return String(r[cN] || '').trim() && String(r[cG] || '').trim() && (cA < 0 || bstOn_(r[cA], true));
  }).map(function (r) {
    var key = cK >= 0 ? String(r[cK] || '').trim() : '';
    return { brand: String(r[cN]).trim(), group: String(r[cG]).trim(),
      portal: key ? (typeof webBrandPortalUrl_ === 'function' ? webBrandPortalUrl_(key) : 'https://meraofficial.co/brand.html#k=' + key) : '' };
  });
}
/** ทุกวันจันทร์ 10 โมง: ส่งสรุปสัปดาห์ก่อนให้แต่ละแบรนด์ */
function dashBrandWeekly(dryRun) {
  if (dryRun !== true && !dashSetting_('Dash Brand Weekly')) { console.log('ปิดสรุปแบรนด์ไว้ (Web Settings › Dash Brand Weekly)'); return []; }
  var to = dashAdd_(dashDay_(new Date()), -1), from = dashAdd_(to, -6);
  var r = dashGet_(from, to, true), out = [];
  dashBrandGroups_().forEach(function (g) {
    var text = dashBrandWeekText_(g.brand, r, g.portal);
    if (!text) { out.push({ brand: g.brand, sent: false, skipped: 'ไม่มีคนดู' }); return; }
    var sent = dryRun === true ? false : bstNotifyText_(g.group, text);
    out.push({ brand: g.brand, sent: sent, text: text });
  });
  console.log(out.map(function (x) { return x.brand + ': ' + (x.skipped || (x.sent ? 'ส่งแล้ว' : dryRun === true ? 'ตัวอย่าง' : 'ส่งไม่สำเร็จ')) + (x.text ? '\n' + x.text : ''); }).join('\n\n'));
  return out;
}

/** สินค้าใหม่ที่ทีมอนุมัติครบ 24 ชม. → บอกแบรนด์ว่ามีคนดู/ขายเท่าไรใน 24 ชม.แรก · ส่งครั้งเดียวต่อคำขอ */
function dashBrandDay1(dryRun) {
  if (typeof bstEditRows_ !== 'function') return [];
  if (dryRun !== true && !dashSetting_('Dash Brand Day1')) return [];
  var props = PropertiesService.getScriptProperties();
  var sent = []; try { sent = JSON.parse(props.getProperty(DASH.DAY1_KEY) || '[]'); } catch (e) { sent = []; }
  var now = Date.now(), due = [];
  bstEditRows_().forEach(function (r) {
    if (r.status !== 'Approved' || !r.decidedAt || sent.indexOf(r.id) >= 0) return;
    var age = now - r.decidedAt; if (age < 864e5 || age > 3 * 864e5) return;    // ครบ 24 ชม. · เกิน 3 วันไม่ส่งย้อน
    var p = {}; try { p = JSON.parse(r.payload || '{}'); } catch (e) { return; }
    if (p.type !== 'new') return;
    due.push({ id: r.id, brand: r.brand, name: (p.changes && p.changes.name) || r.product, t0: r.decidedAt, t1: r.decidedAt + 864e5 });
  });
  if (!due.length) return [];
  var d0 = dashDay_(new Date(Math.min.apply(null, due.map(function (x) { return x.t0; })))), d1 = dashDay_(new Date());
  var tr = dashTraffic_(SpreadsheetApp.openById(DASH.KPI_ID), d0, d1), ord = dashOrders_(d0, d1, dashCatalog_());
  var groups = {}; dashBrandGroups_().forEach(function (g) { groups[dashNorm_(g.brand)] = g; });
  var out = due.map(function (x) {
    var k = dashKey_(x.brand, x.name), views = 0, people = {}, src = {}, sold = 0, colors = {};
    var inWin = function (t, d) { return t ? t >= x.t0 && t < x.t1 : d >= dashDay_(new Date(x.t0)) && d <= dashDay_(new Date(x.t1)); };
    tr.pv.forEach(function (v) { if (dashKey_(v.brand, v.name) === k && inWin(v.t, v.d)) { views++; people[v.vid] = 1; src[v.src] = (src[v.src] || 0) + 1; } });
    ord.items.forEach(function (o) { if (dashKey_(o.brand, o.name) === k && inWin(o.t, o.d)) { sold += o.qty; if (o.color) colors[o.color] = (colors[o.color] || 0) + o.qty; } });
    var g = groups[dashNorm_(x.brand)], res = { id: x.id, brand: x.brand, views: views, sold: sold };
    if (!views && !sold) { res.skipped = 'ไม่มีคนดู'; }
    else if (!g) { res.skipped = 'ไม่มีกลุ่ม LINE'; }
    else {
      var topSrc = Object.keys(src).sort(function (a, b) { return src[b] - src[a]; })[0];
      var cl = Object.keys(colors).filter(function (c) { return c !== '-'; });
      res.text = ['👀 ' + x.name + ' ขึ้นเว็บครบ 1 วันแล้วค่ะ', '',
        '• มีคนเปิดดู ' + dashFmt_(views) + ' ครั้ง · ' + dashFmt_(Object.keys(people).length) + ' คน',
        '• ขายได้ ' + sold + ' ชิ้น' + (cl.length ? ' (' + cl.map(function (c) { return 'สี' + c + (colors[c] > 1 || cl.length > 1 ? ' ' + colors[c] : ''); }).join(', ') + ')' : ''),
      ].concat(topSrc ? ['• คนดูส่วนใหญ่มาจาก ' + topSrc] : []).concat(['', 'ทีมมีร่าจะส่งสรุปให้ทุกวันจันทร์นะคะ']).join('\n');
      res.sent = dryRun === true ? false : bstNotifyText_(g.group, res.text);
    }
    if (dryRun !== true && (res.skipped || res.sent)) sent.push(x.id);
    return res;
  });
  if (dryRun !== true) props.setProperty(DASH.DAY1_KEY, JSON.stringify(sent.slice(-300)));
  console.log(JSON.stringify(out, null, 1));
  return out;
}

/** ดูข้อความทั้งหมดก่อนส่งจริง (ไม่ส่ง LINE) */
function dashPreview() {
  console.log('===== สรุปรายวัน (กลุ่มแอดมิน) =====\n' + dashDailyText_());
  console.log('===== สรุปสัปดาห์ (กลุ่มแบรนด์) =====');
  dashBrandWeekly(true);
  console.log('===== ครบ 1 วันหลังอนุมัติ =====');
  var d = dashBrandDay1(true); if (!d.length) console.log('ตอนนี้ยังไม่มีสินค้าใหม่ที่อนุมัติครบ 24 ชม.');
}

/* ============================== ใช้เอง ============================== */
/** Run ครั้งแรก (และหลังวางไฟล์เวอร์ชันใหม่): สร้างแท็บ OA Daily + ดึงย้อนหลัง + ตั้ง trigger + ทดสอบคำนวณ 7 วันล่าสุด */
function dashSetup() {
  dashOaSheet_(SpreadsheetApp.openById(DASH.KPI_ID));
  try { dashOaSync(); } catch (e) { console.warn('ดึงสถิติ LINE ไม่ได้: ' + e.message); }
  var trig = ScriptApp.getProjectTriggers();
  // trigger เดิม dashOaSync → แทนด้วย dashMorning (ดึง OA + ส่งสรุป)
  trig.forEach(function (t) { if (t.getHandlerFunction() === 'dashOaSync') ScriptApp.deleteTrigger(t); });
  var has = function (fn) { return trig.some(function (t) { return t.getHandlerFunction() === fn; }); };
  if (!has('dashMorning')) ScriptApp.newTrigger('dashMorning').timeBased().everyDays(1).atHour(9).inTimezone(DASH.TZ).create();
  if (!has('dashBrandWeekly')) ScriptApp.newTrigger('dashBrandWeekly').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(10).inTimezone(DASH.TZ).create();
  if (!has('dashBrandDay1')) ScriptApp.newTrigger('dashBrandDay1').timeBased().everyHours(1).create();
  var r = dashGet_('', '', true);
  console.log('7 วันล่าสุด: ' + JSON.stringify(r.totals) + ' · เพื่อน OA: ' + JSON.stringify(r.oa));
  console.log('คนดูสินค้า: ' + JSON.stringify(r.products.totals) + ' · รออนุมัติ ' + r.alerts.pending.length + ' · สต็อก ' + r.alerts.stock.length);
}

/* ============================== ตัวช่วย ============================== */
function dashNum_(v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
function dashNorm_(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function dashKey_(brand, name) { return dashNorm_(brand) + '|' + dashNorm_(name); }
function dashRows_(sh, headRow) {
  var last = dashLastRow_(sh, headRow), cols = sh.getLastColumn();
  if (last <= headRow || cols < 1) return null;
  var head = sh.getRange(headRow, 1, 1, cols).getValues()[0].map(function (x) { return String(x).trim(); });
  return { head: head, rows: sh.getRange(headRow + 1, 1, last - headRow, cols).getValues() };
}

function dashLastRow_(sh, headRow) {
  var last = sh.getLastRow(); if (last <= headRow) return headRow;
  var a = sh.getRange(headRow + 1, 1, last - headRow, 1).getValues();
  for (var i = a.length - 1; i >= 0; i--) if (a[i][0] !== '' && a[i][0] !== null) return headRow + 1 + i;
  return headRow;
}

var DASH_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** ค่าในชีต (Date หรือข้อความหลายแบบ) → 'yyyy-MM-dd' เวลาไทย · อ่านไม่ได้ = '' */
function dashDay_(v) {
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, DASH.TZ, 'yyyy-MM-dd');
  if (typeof v === 'number' && v > 1e11) return Utilities.formatDate(new Date(v), DASH.TZ, 'yyyy-MM-dd');
  var s = String(v || '').trim(); if (!s) return '';
  var m, y, mo, d;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[a-z]*[-\s](\d{2,4})/))) { d = +m[1]; mo = DASH_MON[m[2].toLowerCase()]; y = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) {
    var a = +m[1], b = +m[2]; y = +m[3];
    if (b > 12 && a <= 12) { mo = a; d = b; } else { d = a; mo = b; }   // ปกติ วัน/เดือน/ปี · ถ้าเลขกลาง > 12 = เดือน/วัน/ปี
  } else return '';
  if (y < 100) y += 2000;
  if (y > 2400) y -= 543;                                               // ปี พ.ศ.
  if (!mo || mo > 12 || !d || d > 31) return '';
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
}

function dashAdd_(day, n) {
  var p = day.split('-').map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return t.getUTCFullYear() + '-' + ('0' + (t.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + t.getUTCDate()).slice(-2);
}
function dashDiff_(a, b) {
  var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 864e5);
}
