#!/usr/bin/env python3
"""สร้าง app.<hash>.js ใหม่ จาก app.b973df4c.js (ตัวที่หน้าเว็บใช้อยู่) + ส่วน Reco
แล้วทำหน้า staging-reco/index.html ให้ทดลองก่อน (หน้าเว็บจริงยังไม่เปลี่ยน)"""
import hashlib, os, re, shutil, sys

SITE = sys.argv[1]            # โฟลเดอร์ที่แตก meracatalogue-site.zip ไว้
SRC = os.path.join(SITE, 'assets', 'app.b973df4c.js')
BLOCK = os.path.join(os.path.dirname(__file__), 'reco_block.js')

a = open(SRC, encoding='utf-8').read()
block = open(BLOCK, encoding='utf-8').read()

def rep(old, new, count=1):
    global a
    n = a.count(old)
    assert n == count, (n, old[:80])
    a = a.replace(old, new)

# 1) ส่วน Reco วางก่อน boot
rep("\n(function boot() {", "\n" + block + "\n(function boot() {")

# 2) เรียงสินค้า: มีข้อมูลความชอบ → recoRank · ไม่มี → แบบเดิม
rep("const rankList = list => list.map((p, i) => ({ p, i, n: newAt(p), out: totalStock(p) ? 0 : 1 }))\n  .sort((a, b) => a.out - b.out || b.n - a.n || a.i - b.i).map(x => x.p);",
    "const rankBase = list => list.map((p, i) => ({ p, i, n: newAt(p), out: totalStock(p) ? 0 : 1 }))\n  .sort((a, b) => a.out - b.out || b.n - a.n || a.i - b.i).map(x => x.p);\n"
    "const rankList = list => (typeof recoActive === 'function' && recoActive()) ? recoRank(list) : rankBase(list.filter(shown));")

# 3) หน้าแรก: กรองตามป้าย + แถบป้าย + คำอธิบายการเรียง
rep("const list = rankList(PRODUCTS.filter(p => S.cat === 'all' || p.cat === S.cat));",
    "const list = rankList(PRODUCTS.filter(p => (S.cat === 'all' || p.cat === S.cat) && (!S.tag || hasTag(p, S.tag))));")
rep("'<section id=\"z-shop\" class=\"sec\" style=\"padding-top:12px\"><div class=\"sec-h\"><h2>' + L('สินค้าทั้งหมด', 'All products') + '</h2><small>' + L(PRODUCTS.length + ' สินค้า · ' + BRANDS.length + ' แบรนด์', PRODUCTS.length + ' products · ' + BRANDS.length + ' brands') + '</small></div>'",
    "'<section id=\"z-shop\" class=\"sec\" style=\"padding-top:12px\"><div class=\"sec-h\"><h2>' + L('สินค้าทั้งหมด', 'All products') + '</h2><small>' + (recoPersonal() ? L('เรียงตามที่คุณน่าจะชอบ', 'Sorted for you') : L(PRODUCTS.length + ' สินค้า · ' + BRANDS.length + ' แบรนด์', PRODUCTS.length + ' products · ' + BRANDS.length + ' brands')) + '</small></div>'")
rep("    cats.map(c => '<button class=\"' + (S.cat === c ? 'on' : '') + '\" data-a=\"cat\" data-v=\"' + esc(c) + '\">' + esc(catName(c)) + '</button>').join('') + '</div>' +\n    '<div class=\"hscroll\" data-k=\"brands\"",
    "    cats.map(c => '<button class=\"' + (S.cat === c ? 'on' : '') + '\" data-a=\"cat\" data-v=\"' + esc(c) + '\">' + esc(catName(c)) + '</button>').join('') + '</div>' + tasteCard() + tagBar(PRODUCTS.filter(p => S.cat === 'all' || p.cat === S.cat)) +\n    '<div class=\"hscroll\" data-k=\"brands\"")

# 4) การ์ดสินค้า: ป้ายเล็กใต้ชื่อ
rep("'<span class=\"pn\">' + esc(p.name) + '</span><span class=\"ps\">' + esc([b.name, sizes.length ? sizes.join('/') : (colors.length > 1 ? colors.length + L(' สี', ' colours') : '')].filter(Boolean).join(' · ')) + '</span>' +",
    "'<span class=\"pn\">' + esc(p.name) + '</span><span class=\"ps\">' + esc([b.name, sizes.length ? sizes.join('/') : (colors.length > 1 ? colors.length + L(' สี', ' colours') : '')].filter(Boolean).join(' · ')) + '</span>' + cardTags(p) +")

# 5) หน้าสินค้า: แถวป้ายใต้ชื่อสินค้า
rep("'<div class=\"row\" style=\"align-items:center\"><b style=\"font-size:20px\">' + esc(p.name) + '</b>' + heartBtn(p.id) + '</div>' +",
    "'<div class=\"row\" style=\"align-items:center\"><b style=\"font-size:20px\">' + esc(p.name) + '</b>' + heartBtn(p.id) + '</div>' + productTags(p) +")

# 6) รายละเอียดสินค้า: ตัดข้อมูลที่ลูกค้าไม่ต้องเห็น
rep("const desc = [info.description, info.detail].filter(Boolean);", "const desc = [cleanTxt(info.description), cleanTxt(info.detail)].filter(Boolean);")
rep("  if (info.note) h += '<div class=\"sznote\">' + esc(info.note).replace(/\\n/g, '<br>') + '</div>';\n  return h;",
    "  const note = cleanNote(info.note);\n  if (note) h += '<div class=\"sznote\">' + esc(note).replace(/\\n/g, '<br>') + '</div>';\n  return h;")

# 7) ตารางไซซ์: ใช้ข้อความที่ทำความสะอาดแล้ว + ปุ่มถามไซซ์ทาง LINE
rep("if (info.size) return String(info.size).split(/\\n+/).map(s => s.trim()).filter(Boolean);",
    "if (info.size) { const c = splitSize(cleanTxt(info.size)).lines; if (c.length) return c; }\n  { const f = sizeTextFallback(p, info); if (f) return splitSize(f).lines; }")
rep("if (!lines.length) return '<span class=\"muted\">' + L('สอบถามไซซ์ทาง LINE ได้เลย', 'Ask us about sizing on LINE') + '</span>';",
    "if (!lines.length) return '<span class=\"muted\">' + L('ยังไม่มีตารางไซซ์แบบตัวอักษรของสินค้านี้', 'No written size chart yet') + '</span><br>' + sizeFoot(p);")
rep("  if (!T) return '<ul>' + lines.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';",
    "  if (!T) return '<ul>' + lines.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' + sizeFoot(p);")
rep("  if (!inSheet) h += '<button class=\"link2\" data-a=\"sizeSheet\" data-id=\"' + esc(p.id) + '\">' + L('ดูแบบเต็มจอ', 'Full screen') + '</button>';\n  return h + '</div>';",
    "  if (!inSheet) h += '<button class=\"link2\" data-a=\"sizeSheet\" data-id=\"' + esc(p.id) + '\">' + L('ดูแบบเต็มจอ', 'Full screen') + '</button>';\n  return h + sizeFoot(p) + '</div>';")

# 7b) ป้าย "มือหนึ่ง ไม่มีตำหนิ" ไม่ขึ้นกับสินค้ามีตำหนิ
rep("TRUST().map(t => '<span class=\"pill off\" style=\"gap:4px\">' + IC.ok + esc(t) + '</span>').join('')",
    "TRUST().filter(t => !(isDefect(p) && /ตำหนิ|defect/i.test(t))).map(t => '<span class=\"pill off\" style=\"gap:4px\">' + IC.ok + esc(t) + '</span>').join('')")

# 7c) ป้าย Mera Verified ไม่ขึ้นกับสินค้ามีตำหนิ (การ์ด + หน้าสินค้า) · โหมดจำลอง: คะแนนบนการ์ด
rep("loading=\"lazy\" decoding=\"async\" style=\"object-fit:' + (p.fit || 'cover') + '\">' + verifyBtn() + tag",
    "loading=\"lazy\" decoding=\"async\" style=\"object-fit:' + (p.fit || 'cover') + '\">' + (isDefect(p) ? '' : verifyBtn()) + tag")
rep("alt=\"\"></button>' + verifyBtn();\n  let h = gallery(r.gal.length",
    "alt=\"\"></button>' + (isDefect(p) ? '' : verifyBtn());\n  let h = gallery(r.gal.length")
rep("+ '</span>' + cardTags(p) +", "+ '</span>' + cardTags(p) + demoBadge(p) +")

# 7d) สินค้าหมดเก็บออก: หน้าแบรนด์ + ค้นหา + จำนวนสินค้าบนหน้าแรก · ปุ่มดูรูปตารางไซซ์
rep("const bc = S.bcat, list = ps.filter(p => bc === 'all' || p.cat === bc);", "const bc = S.bcat, list = ps.filter(p => (bc === 'all' || p.cat === bc) && shown(p));")
rep("const res = q ? PRODUCTS.filter(p => [p.name,", "const res = q ? PRODUCTS.filter(shown).filter(p => [p.name,")
rep("L(PRODUCTS.length + ' สินค้า · ' + BRANDS.length + ' แบรนด์', PRODUCTS.length + ' products · ' + BRANDS.length + ' brands')",
    "L(PRODUCTS.filter(shown).length + ' สินค้า · ' + BRANDS.length + ' แบรนด์', PRODUCTS.filter(shown).length + ' products · ' + BRANDS.length + ' brands')")

# 7e) ยังไม่ล็อกอิน: สินค้าทั้งหมดโชว์ 8 ชิ้นแรก ที่เหลือเบลอ + ปุ่มล็อกอิน
rep("(list.length ? '<div class=\"grid2\">' + list.map(p => pcard(p)).join('') + '</div>' : '<p class=\"muted\" style=\"text-align:center;padding:30px\">' + L('ไม่พบสินค้า', 'No products') + '</p>') + '</section>';",
    "(list.length ? gateGrid(list) : '<p class=\"muted\" style=\"text-align:center;padding:30px\">' + L('ไม่พบสินค้า', 'No products') + '</p>') + '</section>';")
rep("  h += '<p style=\"text-align:center;font-size:11px;color:var(--mut);margin:22px 0 14px\">' + L('ไม่มีสินค้าเพิ่มแล้ว', 'No more products",
    "  if (isLoggedIn() || RECO.demo) h += '<p style=\"text-align:center;font-size:11px;color:var(--mut);margin:22px 0 14px\">' + L('ไม่มีสินค้าเพิ่มแล้ว', 'No more products")

# 8) ปุ่ม: ป้าย / หัวใจ / ตะกร้า เก็บความชอบในเครื่อง
rep("    case 'cat': S.cat = v; return render();",
    "    case 'cat': S.cat = v; return render();\n"
    "    case 'guestJoin': return guestJoin();\n"
    "    case 'tasteOpen': return tasteOpen();\n"
    "    case 'tasteFabMin': return tasteFabMin();\n"
    "    case 'szimg': { const p = PRODUCTS.find(x => x.id === id); if (!p) return; const keep = S.sel[id]; S.sel[id] = {}; const base = resolve(p, false).gal; S.sel[id] = keep; const cur = resolve(p, false).gal; let ix = cur.indexOf(base[+v - 1]); if (ix < 0) ix = +v - 1; S.sheet = null; renderOverlay(); const tr = document.querySelector('.pgal .gtrack'); if (tr) tr.scrollTo({ left: ix * tr.clientWidth, behavior: 'smooth' }); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }\n"
    "    case 'otag': { if (S.tag === v && S.view === 'home') { S.tag = ''; return render(); } S.tag = v; tasteTag(v); if (S.view !== 'home') { S.stack = []; S.view = 'home'; S.params = {}; } render(); return scrollToId('z-shop'); }")
rep("case 'wish': toggleWish(id); return render();", "case 'wish': toggleWish(id); if (WISH[id] != null) tasteAdd(id, 2); return render();")
rep("      track('buy', Object.assign(pinfo(p.id), { detail: [r.color, r.size, r.row[2], 'x' + r.qty].filter(Boolean).join(' / ') }));",
    "      track('buy', Object.assign(pinfo(p.id), { detail: [r.color, r.size, r.row[2], 'x' + r.qty].filter(Boolean).join(' / ') })); tasteAdd(p.id, 3);")

# 9) ดูสินค้า = +1 · ล็อกอินแล้วโหลดความชอบจากหลังบ้าน · เปิดเว็บโหลดยอดนิยม/ป้าย
rep("function trackView() {\n", "function trackView() {\n  if (S.view === 'product') tasteAdd(S.params.id, 1);\n")
rep("checkAdmin(); render(); loadCoupons();", "checkAdmin(); loadReco(); render(); loadCoupons();")
rep("  gateBoot();\n  afterGimg(loadContent);", "  gateBoot();\n  afterGimg(loadContent);\n  loadRecoPublic();")

h = hashlib.sha1(a.encode('utf-8')).hexdigest()[:8]
out_name = 'app.%s.js' % h
open(os.path.join(SITE, 'assets', out_name), 'w', encoding='utf-8').write(a)

# หน้า staging-reco: เหมือนหน้าแรก แต่ใช้ app ใหม่ + ไม่ให้ Google เก็บ
idx = open(os.path.join(SITE, 'index.html'), encoding='utf-8').read()
assert 'assets/app.b973df4c.js' in idx
st = idx.replace('assets/app.b973df4c.js', 'assets/' + out_name)
if '<base href' not in st:
    st = st.replace('<head>', '<head>\n<base href="/">', 1)
st = re.sub(r'<title>(.*?)</title>', r'<title>\1 (staging · เรียงตามความชอบ)</title><meta name="robots" content="noindex">', st, count=1)
os.makedirs(os.path.join(SITE, 'staging-reco'), exist_ok=True)
open(os.path.join(SITE, 'staging-reco', 'index.html'), 'w', encoding='utf-8').write(st)
print(out_name)
