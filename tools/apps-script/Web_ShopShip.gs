/**
 * Mera — ค่าส่งต่อร้าน (23 ธ.ค. 2026): 35 บาทต่อร้าน แทน 35 บาทต่อออเดอร์
 * ------------------------------------------------------------
 * ยังไม่ต่อกับระบบ: ต้องเรียก shopShip_ ในจุดที่ Web_Cart.gs คิดราคา "จุดเดียวกัน" ที่ทั้ง
 * quoteCart และ createCartOrder ใช้ (ไม่งั้นยอดไม่ตรงกัน ลูกค้าจะเจอ PRICE_CHANGED)
 *
 *   price = shopShip_(items, price);     // หลังรู้สิทธิ์ส่งฟรี · ก่อนคิดคูปอง
 *
 * - สมาชิกที่ได้ส่งฟรี (shipping = 0) → ฟรีทุกร้าน
 * - โค้ด FREESHIP ลด 35 บาทเท่าเดิม = ฟรี 1 ร้าน (โค้ดคูปองเดิมทำต่อ)
 * - ซื้อร้านเดียว = 35 บาทเท่าเดิม · ปิดได้ทันที: SHOP_SHIP.ON = false
 */
var SHOP_SHIP = { ON: true, FEE: 35 };

function shopShip_(items, price) {
  if (!SHOP_SHIP.ON) return price;
  var free = !(Number(price.shipping) > 0), shops = {}, n = 0;
  (items || []).forEach(function (x) {
    var b = String(x.brand || '').trim();
    if (!b) throw new Error('ไม่พบชื่อแบรนด์ของ ' + x.sku);   // ไม่เดา เพราะค่าส่งจะผิด
    if (shops[b]) return;
    shops[b] = { shipping: free ? 0 : SHOP_SHIP.FEE, shipLabel: free ? price.shipLabel || 'ฟรี' : '' };
    n++;
  });
  if (!n) return price;
  var ship = free ? 0 : n * SHOP_SHIP.FEE;
  return Object.assign({}, price, {
    shops: shops, shipping: ship, shipCost: n * SHOP_SHIP.FEE,
    shipDiscount: free ? n * SHOP_SHIP.FEE : 0,
    total: Number(price.subtotal) + ship,
    shipPolicy: String(price.shipPolicy || '').replace('บาท/ออเดอร์', 'บาท/ร้าน'),
  });
}
