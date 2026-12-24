/**
 * Web_FlexJourney.gs: การ์ด LINE ถึงลูกค้า แบบมีแถบ 5 ขั้น (ตรวจสลิป → ชำระแล้ว → แบรนด์ส่ง → นำจ่าย → ถึงแล้ว)
 * ดีไซน์: แคนวาส Mera Seller · "LINE ถึงลูกค้า · สถานะออเดอร์ทุกขั้น"
 *
 * เปิด/ปิดด้วย Script Property JOURNEY_CARD = on (ปิด = ใช้การ์ดเดิมใน Web_Flex.gs)
 * Web_Flex.gs เรียก webJourneyFlex_ ก่อน ถ้าเปิดอยู่ · trSync เรียก jcTrackNotify_ (นำจ่าย / ส่งถึงแล้ว)
 *
 * คำสั่ง: jcPreview (ส่งการ์ดตัวอย่างทุกแบบเข้ากลุ่มทีม) · jcOn · jcOff
 */
var JC = {
  R: '#841132', G: '#17652F', Y: '#8a5a00', GRAY: '#6b6b6b',
  DARK: '#3a0716', MUTED: '#5e2a37', LINE: '#d9cfc9', SOFT: '#f0e4dc', CREAM: '#FFFBED',
  PILL: { '#841132': '#FCE4E8', '#17652F': '#E7F4EA', '#8a5a00': '#FFF1CC', '#6b6b6b': '#EEEEEE' },
  STEPS: ['ตรวจสลิป', 'ชำระแล้ว', 'แบรนด์ส่ง', 'นำจ่าย', 'ถึงแล้ว'],
  TZ: 'Asia/Bangkok'
};

function jcOn() { PropertiesService.getScriptProperties().setProperty('JOURNEY_CARD', 'on'); console.log('ใช้การ์ดใหม่แล้ว'); }
function jcOff() { PropertiesService.getScriptProperties().setProperty('JOURNEY_CARD', 'off'); console.log('กลับไปใช้การ์ดเดิม'); }
function jcIsOn_() { return PropertiesService.getScriptProperties().getProperty('JOURNEY_CARD') === 'on'; }

/** การ์ดตามขั้น: received / confirmed / rejected / cancelled / shipped / outfordelivery / delivered */
function webJourneyFlex_(r, kind) {
  var id = String(r['Order ID']);
  var items = (typeof webItemsOf_ === 'function') ? webItemsOf_(r) : [];
  if (!items.length) items = [{ brand: r['Brand'], name: r['Product Name'], color: r['Color'], size: r['Size'], qty: r['Qty'] }];
  if ((kind === 'shipped' || kind === 'outfordelivery' || kind === 'delivered') && r._shipBrand) {
    var mine = items.filter(function (it) { return it.brand === r._shipBrand; });
    if (mine.length) items = mine;
  }
  var multiBrand = new Set(((typeof webItemsOf_ === 'function') ? webItemsOf_(r) : items).map(function (it) { return it.brand; })).size > 1;
  var eta = (typeof webEta_ === 'function') ? webEta_(r['Paid At'] || r['Created At']) : { label: '-' };
  var trk = String(r['Tracking Number'] || ''), carrier = String(r['Shipping Company'] || '');
  var auto = String(PropertiesService.getScriptProperties().getProperty('SLIP_AUTO') || '') === 'on';

  var K = {
    received: { at: 0, c: JC.R, tag: 'รอยืนยัน', title: 'ได้รับออเดอร์แล้ว',
      text: auto ? 'กำลังตรวจสลิป ปกติไม่เกิน 5 นาที ผลจะแจ้งในแชทนี้' : 'ทีม Mera กำลังตรวจสลิป (ภายใน 1 ชม.) ผลจะแจ้งในแชทนี้',
      kv: ['ยอดชำระ', jcBaht_(r['Total'])], alt: 'ได้รับออเดอร์แล้ว' },
    confirmed: { at: 1, c: JC.G, tag: 'ยืนยันแล้ว', title: 'ชำระเงินเรียบร้อย',
      text: multiBrand ? 'แต่ละแบรนด์กำลังแพ็กของ สินค้าอาจมาแยกกล่องตามแบรนด์ จะแจ้งเลขพัสดุเมื่อส่งแล้ว' : 'แบรนด์กำลังแพ็กของ จะแจ้งเลขพัสดุเมื่อส่งแล้ว',
      kv: ['คาดว่าจะได้รับ', jcEta_(eta.label)], alt: 'ยืนยันออเดอร์แล้ว' },
    rejected: { at: 0, c: JC.Y, tag: 'ต้องแนบใหม่', title: 'สลิปไม่ผ่าน',
      text: (r['Reject Reason'] ? String(r['Reject Reason']) + ' ' : '') + 'แนบสลิปใหม่ หรือทักแอดมินในแชทนี้ได้',
      kv: ['ยอดชำระ', jcBaht_(r['Total'])], btn: 'แนบสลิปใหม่', primary: true, alt: 'สลิปไม่ผ่าน กรุณาแนบใหม่' },
    cancelled: { at: -1, c: JC.GRAY, tag: 'ยกเลิกแล้ว', title: 'ยกเลิกออเดอร์แล้ว',
      text: 'หากโอนเงินแล้ว ทีม Mera จะติดต่อเรื่องคืนเงินในแชทนี้', kv: ['ยอดชำระ', jcBaht_(r['Total'])], noBtn: true, alt: 'ยกเลิกออเดอร์แล้ว' },
    shipped: { at: 2, c: JC.R, tag: 'จัดส่งแล้ว', title: 'แบรนด์ส่งของแล้ว',
      text: (r._shipTotal > 1 ? 'ส่งแล้ว ' + r._shipDone + ' จาก ' + r._shipTotal + ' แบรนด์' + (r._shipDone < r._shipTotal ? ' แบรนด์ที่เหลือจะแจ้งแยก · ' : ' ครบทุกแบรนด์ · ') : '') + 'เราจะแจ้งอีกครั้งตอนพัสดุออกนำจ่าย',
      kv: ['ส่งเมื่อ', jcDate_(new Date())], trk: true, btn: 'ยืนยันได้รับของ', alt: 'จัดส่งสินค้าแล้ว' },
    outfordelivery: { at: 3, c: JC.R, tag: 'นำจ่ายวันนี้', title: 'พัสดุกำลังนำจ่ายวันนี้',
      text: 'โปรดเตรียมรับของนะคะ', kv: ['อัปเดตจากขนส่ง', jcDate_(r._eventAt, true)], trk: true, alt: 'พัสดุกำลังนำจ่ายวันนี้' },
    delivered: { at: 4, c: JC.G, tag: 'ส่งถึงแล้ว', title: 'ส่งถึงแล้ว',
      text: 'ได้รับของครบแล้ว กดยืนยันรับของได้เลย มีปัญหาตอบกลับข้อความนี้ได้',
      kv: ['ถึงเมื่อ', jcDate_(r._eventAt, true)], trk: true, btn: 'ยืนยันรับของ', primary: true, alt: 'พัสดุส่งถึงแล้ว' }
  }[kind];
  if (!K) throw new Error('unknown kind ' + kind);

  var body = [
    { type: 'box', layout: 'horizontal', alignItems: 'center', contents: [
      { type: 'text', text: 'MERA · ' + id, size: 'xs', weight: 'bold', color: JC.MUTED, flex: 1 },
      { type: 'box', layout: 'vertical', flex: 0, backgroundColor: JC.PILL[K.c], cornerRadius: 'xxl', paddingStart: '10px', paddingEnd: '10px', paddingTop: '2px', paddingBottom: '2px',
        contents: [{ type: 'text', text: K.tag, size: 'xs', weight: 'bold', color: K.c }] }
    ] }
  ];
  if (K.at >= 0) body.push(jcSteps_(K.at, K.c));
  body.push({ type: 'text', text: K.title, size: 'xl', weight: 'bold', color: JC.DARK, wrap: true, margin: 'lg' });
  body.push({ type: 'text', text: K.text, size: 'sm', color: JC.MUTED, wrap: true, margin: 'xs' });
  body.push({ type: 'separator', margin: 'lg', color: JC.SOFT });

  var what = items.length === 1 ? jcItemName_(items[0])
    : jcItemName_(items[0]) + ' และอีก ' + (items.length - 1) + ' รายการ';
  body.push({ type: 'box', layout: 'horizontal', margin: 'lg', spacing: 'md', contents: [
    jcKv_('สินค้า', what), jcKv_(K.kv[0], K.kv[1])
  ] });
  if (K.trk && trk) body.push({ type: 'box', layout: 'vertical', margin: 'md', contents: [jcKv_((carrier ? carrier + ' · ' : '') + 'เลขพัสดุ', trk)] });

  var footer = [];
  if (K.trk && trk && kind === 'shipped') {
    footer.push({ type: 'button', style: 'secondary', height: 'sm', action: { type: 'clipboard', label: 'คัดลอกเลขพัสดุ', clipboardText: trk } });
  }
  if (!K.noBtn) {
    footer.push({ type: 'button', style: K.primary ? 'primary' : 'secondary', height: 'sm', color: K.primary ? JC.R : '#FCE4E8',
      action: { type: 'uri', label: K.btn || 'ดูสถานะออเดอร์', uri: webOrderUrl_(id) } });
  }
  footer.push({ type: 'text', text: 'ขอบคุณที่ช้อปกับ Mera', size: 'xxs', color: JC.MUTED, align: 'center', margin: 'md' });

  return { type: 'flex', altText: K.alt + ' ' + id, contents: { type: 'bubble', size: 'mega',
    body: { type: 'box', layout: 'vertical', paddingAll: '18px', contents: body },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', paddingStart: '18px', paddingEnd: '18px', paddingBottom: '16px', contents: footer } } };
}

/** แถบ 5 ขั้น: วงกลม + เส้นเชื่อม + ชื่อขั้น */
function jcSteps_(at, c) {
  var cols = JC.STEPS.map(function (t, i) {
    var done = i <= at, now = i === at;
    var dot = { type: 'box', layout: 'vertical', width: '26px', height: '26px', cornerRadius: 'xxl', flex: 0,
      borderWidth: '2px', borderColor: done ? c : JC.LINE, backgroundColor: now ? c : '#FFFFFF', justifyContent: 'center', alignItems: 'center',
      contents: [{ type: 'text', text: done && !now ? '✓' : String(i + 1), size: 'xxs', weight: 'bold', color: now ? '#FFFFFF' : (done ? c : '#b8aaa3'), align: 'center' }] };
    var bar = function (on, show) { return { type: 'box', layout: 'vertical', flex: 1, height: '2px', backgroundColor: show ? (on ? c : JC.LINE) : '#FFFFFF', contents: [] }; };
    return { type: 'box', layout: 'vertical', flex: 1, spacing: 'xs', contents: [
      { type: 'box', layout: 'horizontal', alignItems: 'center', contents: [bar(i <= at, i > 0), dot, bar(i < at, i < 4)] },
      { type: 'text', text: t, size: 'xxs', align: 'center', color: done ? JC.DARK : '#8a7a74', weight: now ? 'bold' : 'regular' }
    ] };
  });
  return { type: 'box', layout: 'horizontal', margin: 'lg', contents: cols };
}

function jcKv_(k, v) {
  return { type: 'box', layout: 'vertical', flex: 1, contents: [
    { type: 'text', text: String(k), size: 'xs', color: JC.MUTED, wrap: true },
    { type: 'text', text: String(v || '-'), size: 'sm', weight: 'bold', color: JC.DARK, wrap: true }
  ] };
}
function jcItemName_(it) { return [it.name || it.sku, it.color].filter(Boolean).join(' · ') + (Number(it.qty) > 1 ? ' ×' + it.qty : ''); }
function jcBaht_(n) { return '฿' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
var JC_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
/** วันที่แบบไทย มีปี พ.ศ.: withTime → '27 ธ.ค. 2569 · 14:20 น.' */
function jcDate_(d, withTime) {
  d = d ? new Date(d) : new Date(); if (isNaN(d.getTime())) d = new Date();
  var p = Utilities.formatDate(d, JC.TZ, 'd|M|yyyy|HH:mm').split('|');
  return p[0] + ' ' + JC_MONTHS[Number(p[1]) - 1] + ' ' + (Number(p[2]) + 543) + (withTime ? ' · ' + p[3] + ' น.' : '');
}
function jcEta_(label) { label = String(label || '-'); return /\d{4}/.test(label) || label === '-' ? label : label + ' ' + (Number(Utilities.formatDate(new Date(), JC.TZ, 'yyyy')) + 543); }

/* ---------- นำจ่าย / ส่งถึงแล้ว: trSync เรียกหลังอัปเดตสถานะ ---------- */
function jcTrackNotify_(sh, act) {
  if (!jcIsOn_()) return;
  var kindOf = { OutForDelivery: 'outfordelivery', Delivered: 'delivered' };
  var p = PropertiesService.getScriptProperties(), sent = {};
  try { sent = JSON.parse(p.getProperty('TRACK17_CUST') || '{}'); } catch (e) {}
  var t = null, n = 0;
  trRows_(sh).forEach(function (row) {
    var kind = kindOf[String(row.Status)], tk = String(row.Tracking).replace(/^'/, '');
    if (!kind || !act[tk]) return;
    String(row.Orders || '').split(/,\s*/).filter(Boolean).forEach(function (id) {
      var key = tk + '|' + id + '|' + kind;
      if (sent[key]) return;
      t = t || webOrders_();
      var r = t.find(id);
      if (!r || !r['LINE User ID'] || /Received|Cancelled/.test(String(r['Status'])) || r['Received At']) { sent[key] = 'skip'; return; }
      // ส่งถึงแล้วก่อนเห็นนำจ่าย → ไม่ต้องส่งนำจ่ายย้อนหลัง
      if (kind === 'delivered') sent[tk + '|' + id + '|outfordelivery'] = sent[tk + '|' + id + '|outfordelivery'] || 'skip';
      var view = Object.assign({}, r, { 'Tracking Number': tk, 'Shipping Company': act[tk].carrier || r['Shipping Company'],
        _shipBrand: act[tk].brands.length === 1 ? act[tk].brands[0] : '', _eventAt: row['Last Event At'] || new Date() });
      sent[key] = webNotifyCustomer_(t, view, kind) || 'sent';
      n++;
    });
  });
  p.setProperty('TRACK17_CUST', JSON.stringify(sent));
  if (n) console.log('jcTrackNotify_: ส่ง ' + n + ' ข้อความ');
}

/* ---------- ทดสอบ: ส่งการ์ดตัวอย่างทุกแบบเข้ากลุ่มทีม (ไม่ส่งหาลูกค้า) ---------- */
function jcPreview() {
  var gid = webProp_('ADMIN_GROUP_ID', '');
  if (!gid) return console.log('ไม่มี ADMIN_GROUP_ID');
  var r = { 'Order ID': 'MO-TEST', 'Total': 1290, 'Created At': new Date(), 'Paid At': new Date(), 'Brand': 'Narris',
    'Product Name': 'Hobo Bag', 'Color': 'ดำ', 'Size': 'Free Size', 'Qty': 1, 'Tracking Number': '820000000099', 'Shipping Company': 'J&T Express',
    'Reject Reason': 'ยอดในสลิปไม่ตรงกับออเดอร์', _eventAt: new Date() };
  var kinds = ['received', 'confirmed', 'shipped', 'outfordelivery', 'delivered', 'rejected', 'cancelled'];
  for (var i = 0; i < kinds.length; i += 5) {
    console.log(webPush_(gid, kinds.slice(i, i + 5).map(function (k) { return webJourneyFlex_(r, k); })));
  }
}

/** ตรวจว่า LINE รับการ์ดทุกแบบได้ (ไม่ส่งหาใคร: ใช้ endpoint validate ของ LINE) */
function jcValidate() {
  var token = (typeof gbToken_ === 'function') ? gbToken_() : webProp_('LINE_CHANNEL_ACCESS_TOKEN', '');
  var r = { 'Order ID': 'MO-TEST', 'Total': 1290, 'Created At': new Date(), 'Brand': 'Narris', 'Product Name': 'Hobo Bag', 'Color': 'ดำ', 'Qty': 1,
    'Tracking Number': '820000000099', 'Shipping Company': 'J&T Express', 'Reject Reason': 'ยอดไม่ตรง', _eventAt: new Date() };
  ['received', 'confirmed', 'shipped', 'outfordelivery', 'delivered', 'rejected', 'cancelled'].forEach(function (k) {
    var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/validate/push', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ messages: [webJourneyFlex_(r, k)] }) });
    console.log(k + ': ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 300));
  });
}
