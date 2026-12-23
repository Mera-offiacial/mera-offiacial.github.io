// node tools/apps-script/test_shopship.js
const fs = require('fs'), path = require('path');
const { f, C } = new Function(fs.readFileSync(path.join(__dirname, 'Web_ShopShip.gs'), 'utf8') + ';return { f: shopShip_, C: SHOP_SHIP };')();
let ok = 0, bad = 0; const t = (n, c, i) => { c ? ok++ : (bad++, console.log('FAIL', n, JSON.stringify(i))); };
const P = (subtotal, shipping, shipLabel = '') => ({ subtotal, shipping, shipLabel, shipCost: 35, shipDiscount: 0, total: subtotal + shipping, shipPolicy: 'สมาชิก 25 คนแรกส่งฟรีทุกออเดอร์ · หลังจากนั้นค่าส่ง 35 บาท/ออเดอร์' });
const I = (...b) => b.map((brand, i) => ({ sku: 'S' + i, brand }));
let r = f(I('A'), P(210, 35)); t('1 ร้าน = 35', r.shipping === 35 && r.total === 245, r);
r = f(I('A', 'A', ' A '), P(600, 35)); t('ร้านเดียวหลายชิ้น = 35', r.shipping === 35, r);
r = f(I('A', 'B', 'C'), P(1175, 35)); t('3 ร้าน = 105', r.shipping === 105 && r.total === 1280 && r.shops.B.shipping === 35 && r.shipCost === 105, r);
t('ข้อความนโยบาย', /35 บาท\/ร้าน$/.test(r.shipPolicy), r.shipPolicy);
r = f(I('A', 'B'), P(500, 0, 'ฟรี · สมาชิก')); t('สมาชิกส่งฟรี = ฟรีทุกร้าน', r.shipping === 0 && r.total === 500 && r.shops.B.shipLabel === 'ฟรี · สมาชิก' && r.shipDiscount === 70, r);
const src = P(500, 35); f(I('A', 'B'), src); t('ไม่แก้ของเดิม', src.shipping === 35 && !src.shops);
let e = 0; try { f([{ sku: 'X', brand: '' }], P(1, 35)); } catch (x) { e = 1; } t('ไม่มีแบรนด์ = หยุด', e);
C.ON = false; r = f(I('A', 'B'), P(500, 35)); t('ปิดสวิตช์ = แบบเดิม', r.shipping === 35 && !r.shops, r);
console.log(ok + ' ผ่าน / ' + bad + ' ไม่ผ่าน'); process.exit(bad ? 1 : 0);
