# ขึ้นเว็บจริง: Group Buy UX ใหม่ (8 ธ.ค. 2026)
- `index.html` เปลี่ยนจาก app.90ed5339.js + checkout.74d47603.js → `app.3e706af6.js` + `checkout.a9b67877.js` (คุณวีวี่ตรวจที่ /staging-gb/ แล้ว)
- `app.3e706af6.js` = app.ff5626ae.js + `DEALPAY_ON`: หน้าชำระมัดจำบนเว็บเปิดเฉพาะ path `/staging*` · เว็บจริงปุ่ม "จองราคาส่ง · มัดจำ" ใช้ `bookDeal` (สมัครสมาชิก → จองผ่าน LINE ระบบเดิม) จนกว่าจะต่อ Apps Script รับมัดจำ
- สิ่งที่ลูกค้าเห็นบนเว็บจริง: ปุ่ม 2 ทางใต้แบนเนอร์, แท็บ Group Buy (กริด 2 คอลัมน์ + หัวใหม่), แผ่น "Group Buy คืออะไร?", หน้าดีลแบบใหม่, ข้อความกติกา (ค่าส่ง 35 · ส่งฟรี 25 คนแรก · รอบ 5–7 วัน · ได้ของ 3 วันหลังปิดรอบ)
- ย้อนกลับ: เปลี่ยน `index.html` ใน zip กลับเป็น app.90ed5339.js + checkout.74d47603.js

# หน้าแบรนด์ (Mera Seller) เปิดเร็วขึ้น ทดลองที่ /staging/brand.html (8 ธ.ค. 2026)
- ระหว่างรอโหลดครั้งแรก: โลโก้ MERA กระพริบกลางจอแบบหน้า Catalog (แทนวงหมุนเล็ก)
- เปิดครั้งถัดไป: โชว์ข้อมูลรอบก่อนจากเครื่องทันที (localStorage `mera-brand-cache-v1` · เฉพาะลิงก์แบรนด์เดียวกัน · เก็บไม่เกิน 3 วัน · ลบเมื่อลิงก์ใช้ไม่ได้) แล้วอัปเดตจากระบบเบื้องหลัง · ปุ่มโหลดใหม่หมุนระหว่างอัปเดต
- ยิง brandOrders / brandCampaign / brandProducts พร้อมกัน (เดิมรอออเดอร์เสร็จก่อนค่อยโหลดแคมเปญ · สินค้าโหลดตอนกดแท็บ) · ไม่ทับสต็อกที่แบรนด์กำลังแก้
- วัดจริง 8 ธ.ค.: Apps Script ตอบ brandOrders 7–10 วิ · brandProducts 7–9 วิ · brandCampaign 5–6 วิ (ตัวหน้าเว็บโหลด 0.3 วิ) → ช้าที่ Apps Script ไม่ใช่หน้าเว็บ
- `staging/brand.html` = brand.html + ด้านบน + `<base href="/">` · ผ่านแล้วค่อยคัดลอกทับ brand.html (เอา `<base>` ออก)

# /staging-gb/ รอบ 7: หัวแท็บ Group Buy ใหม่ (8 ธ.ค. 2026)
- `assets/app.ff5626ae.js` = app.ce077673.js + หัวแดงใหม่: เอาแถบชมพูขวาออก · มุมล่างโค้ง · ป้าย "✦ Group Buy" + ปุ่ม "วิธีซื้อ ?" แถวบน · หัวข้อ "ซื้อปลีก ราคาส่ง" · ประโยครอง 2 บรรทัด · นับถอยหลังมีไอคอนนาฬิกา · ดาว ✦ จาง ๆ มุมขวา · ใช้เฉพาะ `/staging-gb/` (คลาสป้ายชื่อ `gbtag` เพราะ `.tag` ชนกับ CSS เดิม)

# /staging-gb/ รอบ 6: แท็บ Group Buy เป็นกริด 2 คอลัมน์ (8 ธ.ค. 2026)
- `assets/app.ce077673.js` = app.6d7215b5.js + การ์ดเล็ก `gcard` (รูปสี่เหลี่ยมจัตุรัส, แบรนด์, ชื่อ, ราคาส่ง, ราคาขั้นถูกสุด, ยอดจองรวม) · หัวแดงเตี้ยลง · เห็นได้ 4 ดีลในจอแรก ไม่ต้องเลื่อนทีละใบ · ใช้เฉพาะ `/staging-gb/`

# /staging-gb/ รอบ 5: ครบทุกกติกา (8 ธ.ค. 2026)
- `assets/app.6d7215b5.js` = app.a5e30c13.js + ข้อความ · ใช้เฉพาะ `/staging-gb/`
- แจ้งผลทาง LINE เมื่อยอดครบ หรือเมื่อปิดรอบ (ไม่เกิน 5–7 วัน) · ชำระส่วนที่เหลือเมื่อยอดครบ · ไม่มีช่องสีเหลืองเหลือแล้ว
- เหลือก่อนเปิดใช้จริง: Apps Script รับจองดีล + มัดจำ (QR พร้อมเพย์ + สลิป) · แล้วเปลี่ยน `index.html` เป็น app.6d7215b5.js + checkout.a9b67877.js

# /staging-gb/ รอบ 4: ส่งฟรี 25 คนแรก + มัดจำเก็บไว้ดีลหน้า (8 ธ.ค. 2026)
- `assets/app.a5e30c13.js` = app.86a2cf1d.js + ข้อความกติกา · ใช้เฉพาะ `/staging-gb/`
- ส่งฟรี 25 คนแรก นับรวมทุกดีลและแคมเปญ · ไม่ครบยอด = คืนมัดจำ หรือเก็บไว้ใช้ดีลหน้า · ไม่ชำระส่วนที่เหลือตามเวลา = ดีลไม่จบ คืนมัดจำ หรือเก็บไว้ใช้ดีลหน้า
- ยังเป็นช่องสีเหลือง: แจ้งผลภายใน [24 ชม.], ชำระส่วนที่เหลือภายใน [X ชม.]

# /staging-gb/ รอบ 3: กติกา Group Buy จริง + ใช้ที่อยู่เดิม (8 ธ.ค. 2026)
- `assets/app.86a2cf1d.js` = app.af8d801a.js + ด้านล่าง · `assets/checkout.a9b67877.js` = checkout.74d47603.js + `MeraCheckout.profile()` (คืนชื่อ/ที่อยู่ที่บันทึกไว้ ผ่าน api('profile') เดิม) · ใช้เฉพาะ `/staging-gb/`
- กติกาจากทีม: ค่าส่งจริง 35 บาท · 25 คนแรกของรอบส่งฟรี · รอบละ 5–7 วัน · ไม่ครบยอด = คืนมัดจำหรือเก็บไว้กับ Mera · มัดจำ 50 บาท ต้องจ่ายก่อนการจองถึงนับ · ได้ของภายใน 3 วันหลังปิดรอบ
- หน้าชำระมัดจำ: ตัดฟอร์มกรอกใหม่ → การ์ด "ส่งถึง" ใช้ชื่อ/เบอร์/ที่อยู่เดียวกับการสั่งซื้อปกติ (กด "เปลี่ยน" แก้ได้ · ไม่มีที่อยู่ = แสดงช่องกรอก) · กดจองต้องผ่าน requireMember ก่อน (เหมือนจองผ่าน LINE)
- ค่าจัดส่ง 35 บาท + ป้าย 25 คนแรกส่งฟรี · "จ่ายเพิ่มเมื่อครบยอด" รวมค่าส่งแล้ว · ไทม์ไลน์/หน้าดีล/แผ่นแนะนำบอก "ได้ของภายใน 3 วันหลังปิดรอบ"
- ยังเป็นช่องสีเหลือง: แจ้งผลภายใน [24 ชม.], ชำระส่วนที่เหลือภายใน [X ชม.], ไม่ชำระตามเวลา [เงื่อนไขมัดจำ] · ปุ่มยืนยันยังไม่ตัดเงิน (รอ Apps Script)

# /staging-gb/ รอบ 2: แท็บ Group Buy + หน้าชำระมัดจำ (8 ธ.ค. 2026)
- `assets/app.af8d801a.js` = app.f0c185fe.js + ด้านล่างนี้ · `/staging-gb/` เปลี่ยนมาใช้ไฟล์นี้ · หน้าเว็บจริงและ `/staging/` ไม่เปลี่ยน
- แถบเมนูล่าง: เพิ่มแท็บ "Group Buy" (ไอคอนป้ายราคา + ดาว) → หน้าใหม่ `gb` (`vGB`): หัวแดง "ซื้อปลีก ราคาส่ง ✦" + นับถอยหลังรอบที่ปิดเร็วสุด + ปุ่มวิธีซื้อ, แท็บหมวด, การ์ดดีลเต็มความกว้าง เรียงใกล้ปิดรอบก่อน
- ปุ่ม "ซื้อปลีก ราคาส่ง" หน้าแรก และปุ่ม "เริ่มช้อปราคาส่ง" ในแผ่นแนะนำ → ไปแท็บ Group Buy
- หน้าดีล (ลดความรก): ราคาใหญ่ + ป้ายขั้นราคา 1 แถว + แถบยอดจองรวม/ขาดอีก + บรรทัดเดียว "ซื้อแค่ 1 ชิ้นก็ได้ราคาส่ง · มัดจำ · Group Buy คืออะไร?" · เอากล่องราคาปกติ/กล่องข้อมูล 4 ช่อง/เงื่อนไขพับออก · ปุ่มหลัก "จองราคาส่ง · มัดจำ X" → หน้าชำระมัดจำ · "หรือจองผ่าน LINE" ยังอยู่เป็นลิงก์เล็ก
- หน้าใหม่ `dealpay` (`vDealPay`, Level 3): สินค้าที่เลือก, สรุปยอด (จ่ายวันนี้ = มัดจำ × จำนวน, ราคาส่ง, หักมัดจำ, ค่าส่ง, จ่ายเพิ่มเมื่อครบยอด, ราคาขั้นถูกสุด), ชื่อ/เบอร์/ที่อยู่, หลังจากนี้, เงื่อนไขการคืนเงิน, ติ๊กยอมรับ → ปุ่มยืนยันกดได้
- **หน้าทดลองเท่านั้น:** ปุ่ม "ยืนยันและชำระมัดจำ" ยังไม่ส่งข้อมูล ไม่สร้าง QR ไม่ตัดเงิน (ขึ้นข้อความ "หน้าทดลอง") · ต้องมี Apps Script รับจองดีล + มัดจำ (เช่น action `createDealOrder` ใน Web_Order.gs ซึ่งไม่อยู่ใน repo) ก่อนเปิดใช้จริง · ช่องสีเหลือง = กติกาที่ทีมต้องกำหนด (ค่าส่ง, แจ้งผลภายใน, ชำระส่วนที่เหลือภายใน, ไม่ชำระตามเวลา, วันได้ของ)

# ทดลอง Group Buy แบบใหม่ที่ /staging-gb/ (8 ธ.ค. 2026)
- `assets/app.f0c185fe.js` = app.90ed5339.js (ตัวเดียวกับหน้าเว็บจริง) + Group Buy UX ใหม่ · ใช้เฉพาะ `/staging-gb/` · หน้าเว็บจริงและ `/staging/` (ทดลอง WebP) ไม่เปลี่ยน
- หน้าแรก: ปุ่ม 2 ทางใต้แบนเนอร์ "ซื้อได้เลย · ได้ของใน 1–3 วัน" | "✦ ซื้อปลีก ราคาส่ง · 1 ชิ้นก็ได้ · รอปิดรอบ" (+ จำนวนดีล) · หัวข้อ "ซื้อปลีก ราคาส่ง ✦" + นับถอยหลังปิดรอบ + แถบสั้น "ซื้อแค่ 1 ชิ้นก็ได้ราคาส่ง" กับปุ่ม "วิธีซื้อ"
- การ์ดดีล: ป้าย "ราคาส่ง" + "ซื้อ 1 ชิ้นก็ได้" · "ครบ 5 ชิ้น" → "รวมยอดครบ 5" · "จองแล้ว" → "ยอดจองรวม"
- Level 1 (แผ่น "วิธีซื้อ" / เมนู → Group Buy คืออะไร?): แทนรูปสไลด์ HOW ด้วยแผ่นสั้น: หัวข้อ "ซื้อแค่ 1 ชิ้น ก็ได้ราคาส่ง!", คุณ 1 ชิ้น + คนอื่น ๆ = ราคาส่ง, เทียบราคา ซื้อได้เลย / รวมยอดครบ (ตัวอย่างจากดีลแรกที่ราคาซื้อได้เลยสูงกว่า), 3 ขั้นตอน, คืนมัดจำ, เงื่อนไขพับไว้, ปุ่ม "เริ่มช้อปราคาส่ง →" (action `howGo`) · ฟังก์ชันเดิมเก็บไว้เป็น `sheetHowOld`
- Level 2 (หน้าดีล): ราคาแต่ละขั้นเป็น "ราคาส่ง · รวมยอดครบ N ชิ้น" · กล่องชมพู: ยอดจองตอนนี้ x/N + ขาดอีก, ต้องการ, มัดจำ/ชิ้น, ปิดรอบ (+นับถอยหลัง), ได้ของ (จากคอลัมน์ `shipLabel` หรือ `ship` ในชีตดีล ถ้าไม่มี = "หลังปิดรอบ") · เงื่อนไขดีลเป็นหัวข้อพับ
- CSS ใหม่ฉีดจาก JS ตอนโหลด (ไม่แก้ app.5edf29cd.css)
- **ยังไม่ได้ทำ:** Level 3 (หน้าก่อนจ่ายมัดจำ) อยู่ที่ระบบจองดีล (mera-deal.netlify.app / LINE) ไม่อยู่ใน repo นี้
- ผ่านแล้ว: เปลี่ยน `index.html` ใน zip จาก app.90ed5339.js เป็น app.f0c185fe.js · ย้อนกลับ: เปลี่ยนกลับเป็น app.90ed5339.js

# ทดลองเว็บเร็วขึ้น: รูป WebP ที่ /staging/ (7 ธ.ค. 2026)
- GitHub Actions (ขั้น Mirror Google Drive images) แปลงรูปจาก Drive เป็น WebP เพิ่ม: `gimg/w/<id>-s.webp` กว้าง 720 คุณภาพ 85 (การ์ดสินค้า) · `-l.webp` กว้าง 1080 คุณภาพ 80 (หน้าสินค้า) · รายการใน `data/gimgw.json` · รูปเดิมใน `gimg/` ยังอยู่ครบ
- `assets/app.873faf51.js` = app.90ed5339.js + ใช้รูป WebP เมื่อมี (ขอ ≤600px → -s, ใหญ่กว่า → -l) · ไม่มี WebP → ใช้รูปเดิม และขอ ≤500px ได้รูปเล็ก (-s) แทนรูป 1200px
- ตอนนี้ใช้เฉพาะ `/staging/` · หน้าเว็บจริง (`index.html`) ยังใช้ app.90ed5339.js · ผ่านแล้วค่อยเปลี่ยน index.html เป็น app.873faf51.js
- ทดสอบ (มือถือจำลอง 4G): หน้าแรกเลื่อนจนสุด รูป 2.48 MB → 0.82 MB · การ์ดสินค้าขึ้น 3.3 วิ → 1.7 วิ

# หน้าแบรนด์: แคมเปญ "ช้อปได้ไม่ต้องรองาน Sale" + ยอดขายแคมเปญ (27 พ.ย. 2026)
- Apps Script ไฟล์ใหม่ `tools/apps-script/Web_Campaign.gs` (วางในโปรเจกต์ "Inventory + GB") + `Web_BrandStock.gs` ตัวใหม่ (ส่ง action แคมเปญต่อให้ · ไม่ต้องแก้ webRoute_ เพิ่ม)
- ติดตั้ง: วาง 2 ไฟล์ → Run `campSetup` 1 ครั้ง (สร้างแท็บ `Campaigns` พร้อมแถว CP-001 + แท็บ `Campaign Entries` + ตัวตั้งเวลา `campTick` ทุกชั่วโมง) → Deploy New version
- แท็บ `Campaigns`: วันเปิดรับ / Free Until (ลงทะเบียนภายในวันนี้ไม่หักค่าบริการ) / ปิดรับ / เริ่ม / จบ · Fixed Discount % (ส่วนลดมีร่า · ว่าง = ตั้งเองอย่างเดียว) · ค่าบริการ 5% / 5 ชิ้น / 4% · Status Open = แบรนด์เห็น, Closed = ปิดรับแต่ยังดูยอดได้, Draft = ซ่อน
- `brandCampaign {key}` แคมเปญ + สินค้า (รวมสี/ไซซ์) + สถานะที่ส่ง + ยอดขาย · `brandCampaignSave {key, campaignId, clientRef, agree, items[{product, mode, price, online}]}`
- กติกา: ทุกชิ้นต้องกรอกราคาออนไลน์ของแบรนด์ · ราคาแคมเปญต้องต่ำกว่าราคาบนมีร่าตอนนี้และต่ำกว่าราคาออนไลน์ · หมดสต็อกเลือกไม่ได้ · ไม่ติ๊ก = ถอนออก · แก้ราคา = รอตรวจใหม่ · แจ้งกลุ่มแอดมินทุกครั้ง
- ทีมอนุมัติที่แท็บ Campaign Entries: Status = Approved / Rejected (ใส่ Admin Note ก่อน) → แจ้งกลุ่ม LINE แบรนด์
- ถึงวันเริ่ม `campTick` เปลี่ยน Sale Price ของทุก SKU เป็นราคาแคมเปญ (จำราคาเดิมใน Price Before) · จบ / ถอน / ไม่ผ่าน → คืนราคาเดิม (ถ้ามีคนแก้ราคาไปแล้วจะไม่ทับ และเขียนใน Result) · อนุมัติระหว่างแคมเปญ = ขึ้นทันที
- ระหว่างอยู่ในแคมเปญ brandEdit แก้ราคาขาย/ราคาเต็มไม่ได้ (CAMP_LOCKED)
- ยอดขาย: Web Orders ที่ชำระแล้ว (ไม่นับ Pending Slip / Slip Rejected / Cancelled / Error) ในช่วงแคมเปญ ของรุ่นที่อนุมัติ · ค่าบริการนับชิ้นตามเวลาที่จ่าย
- `brand.html`: ป้ายแคมเปญบนแท็บต้องส่ง / สินค้า → หน้าแคมเปญ (เลือกสินค้า | ยอดขาย) · ยังไม่ติดตั้ง Apps Script = ไม่มีป้าย
- **ยังไม่ได้ทำ:** กันคูปองกับสินค้าราคาแคมเปญ (โค้ดคูปองอยู่ใน Web_Order.gs / Web_Cart.gs ซึ่งไม่อยู่ใน repo · มีฟังก์ชัน `campHasCampaignSku_(skus)` ให้ใส่) · หักค่าบริการในรอบโอน (Web_Payout.gs)
- ทดสอบ: `node tools/apps-script/test_campaign.js tools/apps-script/Web_BrandStock.gs tools/apps-script/Web_Campaign.gs` (73 กรณี) · `python3 tools/apps-script/e2e_campaign.py <โฟลเดอร์เว็บที่แตก zip>` (40 กรณี)

# แท็บสินค้า: แดชบอร์ดรูปสินค้า + แบรนด์ขอแก้ข้อมูลสินค้า (ทีม Mera อนุมัติ) (26 พ.ย. 2026)
- Palm: แก้ได้ทุกอย่างยกเว้นชื่อแบรนด์ · แจ้งทีมทุกครั้ง · ข้อมูลใหม่ต้องรอ Mera อนุมัติ · จำนวน (สต็อก) แค่แจ้ง
- หน้าแบรนด์: แท็บสินค้าเป็นการ์ดรูป 2 คอลัมน์ (สรุป 3 ช่อง, ค้นหา, กรอง ทั้งหมด/ต้องเติม/รอตรวจ, ป้ายหมด/ใกล้หมด/รอตรวจ/ไม่ผ่าน) → แตะเข้าหน้าแก้ไข: รูป ≤5 (เพิ่ม/ลบ/ตั้งหน้าปก), ชื่อ, หมวด, ราคาขาย, ราคาเต็ม, รายละเอียด, วัสดุ, ขนาด, สต็อกรายสี/ไซซ์, เพิ่มสี/ไซซ์ใหม่ · ปุ่มบันทึกเดียว: สต็อก → brandStock (ขึ้นทันที) + ข้อมูลอื่น → brandEdit (รออนุมัติ)
- Apps Script (Web_BrandStock.gs): `brandEdit` → แท็บใหม่ `Product Edits` (PE-0001…, Status Pending) + LINE กลุ่มแอดมิน · คำขอใหม่ของสินค้าเดิมทำให้อันเก่าเป็น Superseded · รูปใหม่อัปโหลดเข้าโฟลเดอร์ Mera Banners ตอนส่ง
- ทีมเลือก Status = Approved → แก้ Product Database (ชื่อ/หมวด/ราคา/% ลด), แถว SKU ใหม่ (MRA เลขสูงสุด+1, Source Form = Mera Seller), Mera Admin: Images (รูป), Product Details (รายละเอียด/วัสดุ/ขนาด), ย้ายคีย์ Images/Product Details/New Tags ตามชื่อใหม่ (ข้อมูลจากฟอร์มเดิมคัดลอกไปไว้) + LINE แจ้งกลุ่มแบรนด์ · Rejected → LINE แจ้งกลุ่มแบรนด์พร้อม Admin Note · ผิดพลาด → กลับเป็น Pending + ข้อความในช่อง Result
- ต้อง Run `bstSetup` 1 ครั้ง (สร้างแท็บ + ตัวจับการเลือก Status `bstOnEdit`) แล้ว Deploy New version
- ทดสอบ: test_brandstock.js 54 · test_brandedit.js 41 · e2e_brandedit.py 22

# แท็บสินค้า: แจ้งทีม Mera ทุกครั้งที่แบรนด์แก้สต็อก (26 พ.ย. 2026)
- Palm ขอให้แจ้งทั้งเพิ่มและลด: หัวข้อความ "📦 แบรนด์เพิ่มสต็อก" / "📉 แบรนด์ลดสต็อก" / "📦 แบรนด์แก้สต็อก" (มีทั้งสองอย่าง)
- ลดจนเหลือ 0 → "⚠️ หมดแล้ว" ท้ายบรรทัด + สรุป "หมด N รายการ"
- หน้าแบรนด์: ข้อความ "ทีม Mera จะได้รับแจ้ง" ทุกการแก้ · ช่องหมายเหตุขึ้นทุกครั้ง
- ต้องวาง Web_BrandStock.gs ใหม่ + Deploy New version · ทดสอบ 54 + 20 กรณี

# หน้าแบรนด์: แท็บ "สินค้า" — แบรนด์ดูสินค้า + เพิ่ม/ลดสต็อกเอง (26 พ.ย. 2026)
- Apps Script ไฟล์ใหม่ `tools/apps-script/Web_BrandStock.gs` (วางในโปรเจกต์ "Inventory + GB") + ใส่ 1 บรรทัดใน `webRoute_` ของ Web_Order.gs:
  `const bst = webBrandStockRoute_(b); if (bst) return bst;` แล้ว Deploy → Edit → New version
- `brandProducts {key}` สินค้าทุก SKU ของแบรนด์ (แถวที่มี Product Status) + จำนวนที่ลูกค้าจองรอโอน
- `brandStock {key, clientRef, changes[{sku,delta}], note}` แก้ Stock (+ Remaining ถ้าไม่ใช่สูตร + Inventory Status) ใต้ lock · ลดต่ำกว่าที่จองไม่ได้ · เพิ่มไม่เกิน 100/SKU · ผิดตัวเดียว = ไม่บันทึกทั้งชุด · กดซ้ำไม่บวกซ้ำ
- มีการเพิ่ม → ข้อความ LINE เข้ากลุ่มแอดมิน (ADMIN_GROUP_ID) ครั้งเดียวต่อการบันทึก · ลดอย่างเดียวไม่แจ้ง · ทุกครั้งลงแท็บใหม่ `Stock Log`
- ปุ่ม "+ ลงสินค้าใหม่" = Google Form ที่ส่งคำตอบเข้าแท็บ Product Responses (ระบบหาลิงก์ให้เอง + เติมชื่อแบรนด์ในข้อ "ชื่อแบรนด์" · ต้อง Run `bstFormCheck` 1 ครั้งเพื่ออนุญาต Google Forms · ยังไม่อนุญาต = ฟอร์มเปล่า) · Web Settings (ไม่บังคับ): `Product Form URL` = ใช้ลิงก์อื่น / `none` = ไม่มีปุ่ม · `Brand Stock` = FALSE ปิดเฉพาะแท็บนี้
- `brand.html`: แท็บที่ 5 "สินค้า" (ตัวเลขบนแท็บ = แบบที่หมด) · สรุปจำนวน · ปุ่ม − / + หรือพิมพ์จำนวน "เหลือ" · แถบบันทึกด้านล่าง + หมายเหตุถึงทีม · ยังไม่ติดตั้ง Apps Script = ขึ้น "ยังไม่เปิดใช้งาน"
- ทดสอบ: `node tools/apps-script/test_brandstock.js tools/apps-script/Web_BrandStock.gs` (52 กรณี) · `python3 tools/apps-script/e2e_brandstock.py <โฟลเดอร์เว็บที่แตก zip>` (20 กรณี)

# ที่มาของคนเข้าเว็บ → KPI Tracker (21 พ.ย. 2026)
- ไฟล์ใหม่ `assets/track.5a01a9fa.js`: จำที่มา (utm / เว็บที่ส่งต่อ / แอป IG-FB-TikTok-LINE / direct) ครั้งแรกและล่าสุด แล้วส่ง visit / view / login / order ไป Apps Script "Mera Traffic" (`tools/apps-script/Traffic.gs`) → แท็บ Traffic + Traffic Visitors ใน KPI Tracker
- `assets/app.29f7b090.js` = app.64da4c68.js + 2 บรรทัด (MeraTrack.view ใน trackView, MeraTrack.login หลังได้ idToken) · checkout.js ไม่แก้ (ใช้ event `mera:order` เดิม)
- `index.html` และ `staging/index.html`: เพิ่ม `window.MERA_TRACK = { api: "" }` + track.js ก่อน checkout.js · api = ลิงก์ /exec ของ Mera Traffic (บัญชี mera.officialteam) · ว่าง = ไม่ส่ง
- ย้อนกลับ: เปลี่ยน app.29f7b090.js → app.64da4c68.js และลบ 2 บรรทัด MERA_TRACK / track.js
- ลิงก์: `https://meraofficial.co/?utm_source=instagram&utm_medium=social&utm_campaign=zensation` (ใส่ `&code=XXX` ต่อได้)
- `oa.html` (ใหม่): ลิงก์ให้คนกดแอดเพื่อน LINE OA แบบนับที่มาได้ → บันทึก visit + view (Product / Deal = "Add LINE OA") แล้วพาไป `line.me/R/ti/p/@652glcdn` · เช่น `https://meraofficial.co/oa.html?utm_source=instagram&utm_medium=social&utm_campaign=zensation`

# แก้โค้ด meraofficial.co: เร็วขึ้น + ถามข้อมูลสมาชิกครั้งเดียว
> **อัปเดต:** ไม่ต้องติดตั้ง `publish-snapshot.gs` แล้ว GitHub Actions (`.github/workflows/pages.yml`) ดึงข้อมูลจาก Apps Script มาเก็บเป็น `data/catalog.json` และ `data/content.json` ทุก 10 นาทีเอง ไม่ต้องใช้ token และไม่ต้องแก้ Apps Script
> หน้าหลักใช้ไฟล์ชุดใหม่แล้ว ถ้าต้องย้อนกลับ แก้ `index.html` ใน zip กลับไปใช้ `app.35fb4581.js`, `checkout.c3b75fab.js`, `app.00ce9518.css` (ไฟล์เดิมยังอยู่)


ใช้คู่กับ `publish-snapshot.gs` (สร้าง `data/catalog.json` และ `data/content.json` ใน repo)

แก้ 2 ไฟล์: `assets/app.js` (A1–A7) และ `assets/checkout.js` (C1–C4)
แต่ละจุด "ค้นหา" ข้อความเดิมแล้ว "แทนที่" หลังแก้ต้องเปลี่ยนชื่อไฟล์หรือเลข `?v=` ใน `index.html` ด้วย เพราะ GitHub Pages ให้เบราว์เซอร์จำไฟล์ไว้ 10 นาที

**ผลลัพธ์ที่ได้**
- เปิดเว็บแล้วเห็นสินค้าทันที ไม่มีป๊อปอัป ไม่รอ Apps Script
- คำถามสมาชิกเหลือชุดเดียว 6 ข้อ ไม่มีข้อซ้ำ
- ถามครั้งเดียว ตอนกด "ซื้อเลย / สั่งซื้อ" หรือ "จองดีลผ่าน LINE" ครั้งแรก
- สมาชิกที่ตอบแล้ว ไม่ถูกถามอีก

---

## ส่วน A: `assets/app.js`

### A1. ใส่รหัส LINE ไว้ในโค้ด
ค้นหา
```js
const LIFF_ID = '';
```
แทนที่
```js
const LIFF_ID = '2011928469-icqhLzdN';
```

### A2. ไม่ขึ้นหน้าหมุนรอตอนเปิดเว็บ
ค้นหา (ใน `initGate`)
```js
  S.gate = { mode: cached ? 'off' : 'loading', step: 0, ans: {} }; render();
```
แทนที่
```js
  S.gate = { mode: 'off', step: 0, ans: {} }; render();
```

### A3. ลูกค้าที่ยังไม่ล็อกอินดูสินค้าได้เลย
ค้นหา
```js
      if (!cached && !browse) setGate({ mode: 'login' }); else if (S.gate && S.gate.mode === 'loading') setGate({ mode: 'off' });
```
แทนที่
```js
      setGate({ mode: 'off' });
```

### A4. ปิดชุดคำถาม 4 ข้อตอนเปิดเว็บ (ย้ายไปรวมกับชุดในหน้าสั่งซื้อแล้ว ดู C1)
ค้นหา (ใน `initGate`)
```js
    else if (r.ok && r.member) setGate({ mode: 'quiz', step: DEMO_START, demoOnly: true, ans: {} });
    else if (r.error === 'login_expired') { liff.logout(); setGate({ mode: 'login' }); }
    else if (r.ok) setGate({ mode: 'quiz', step: 0 });
    else setGate({ mode: 'error', err: L('เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้งนะคะ', 'Could not connect. Please try again') });
```
แทนที่
```js
    else if (r.error === 'login_expired') { liff.logout(); }
    setGate({ mode: 'off' });
```
และในส่วน `catch (e)` ท้าย `initGate` ค้นหา
```js
    if (!cached) setGate({ mode: 'error', err: L('เชื่อมต่อ LINE ไม่สำเร็จ ลองใหม่อีกครั้งนะคะ', 'Could not connect to LINE. Please try again') });
```
แทนที่
```js
    setGate({ mode: 'off' });
```

### A5. ปุ่ม "จองดีลผ่าน LINE" ต้องผ่านการสมัครสมาชิกก่อน
ปุ่มเดิมเป็นลิงก์ตรงไปหน้าจองดีล เปลี่ยนเป็นปุ่มที่ตรวจสมาชิกก่อน

ค้นหา (ใน `vDeal`)
```js
  h += '<a class="btn-line' + (ready ? '' : ' dis') + '" href="' + esc(ready ? dealLink(d) : '#') + '" target="_blank" rel="noopener">' + IC.line + (ready ? L('จองดีลผ่าน LINE', 'Book via LINE') : L('สินค้าหมด', 'Sold out')) + '</a>' +
```
แทนที่
```js
  h += '<button class="btn-line' + (ready ? '' : ' dis') + '"' + (ready ? ' data-a="bookDeal" data-v="' + esc(dealLink(d)) + '"' : ' disabled') + '>' + IC.line + (ready ? L('จองดีลผ่าน LINE', 'Book via LINE') : L('สินค้าหมด', 'Sold out')) + '</button>' +
```

แล้วเพิ่มบรรทัดนี้ **ก่อน** `case 'copyDeal':`
```js
    case 'bookDeal':
      if (!checkoutOn()) { location.href = v; return; }
      toast(L('กำลังตรวจสอบสมาชิก…', 'Checking membership…'));
      window.MeraCheckout.requireMember(() => { location.href = v; }, v);
      return;
```
> ปุ่มเปลี่ยนจาก `<a>` เป็น `<button>` ให้เช็คว่าหน้าตายังเหมือนเดิม ถ้าเพี้ยน เพิ่ม `button.btn-line{border:0;width:100%;font:inherit;cursor:pointer}` ใน CSS
> ลิงก์ "คัดลอกรหัสดีล" ยังกดได้โดยไม่ต้องเป็นสมาชิก ถ้าอยากให้ผ่านการสมัครทุกทาง ให้ลบลิงก์นั้นออก หรือให้แอดมินเช็คในแชท

### A6. โหลดข้อมูลสินค้าจากไฟล์บนเว็บก่อน แล้วค่อยอัปเดตจาก Apps Script
ค้นหา (ใน `boot`)
```js
  render();
  load();
```
แทนที่
```js
  render();
  if (!lastRaw) {
    fetch('data/catalog.json', { cache: 'no-cache' })
      .then(r => (r.ok ? r.text() : null))
      .then(t => {
        if (!t || lastRaw) return;              // ข้อมูลสดมาถึงก่อนแล้ว ไม่ต้องใช้
        const d = JSON.parse(t);
        if (applyLive(d)) { lastRaw = t; S.live = d.updatedAt; render(); }
      })
      .catch(() => {});
  }
  load();                                        // ยังดึงข้อมูลสดตามหลังเหมือนเดิม
```

### A7. แบนเนอร์และข้อความ ใช้ไฟล์บนเว็บก่อนเช่นกัน
เพิ่ม **ก่อน** บรรทัดแรกของ `loadContent` (`try { const c = JSON.parse(localStorage.getItem(CONTENT_KEY) ...`)
```js
  let hasContent = false; try { hasContent = !!localStorage.getItem(CONTENT_KEY); } catch (_) {}
  if (!hasContent) {
    fetch('data/content.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => {
      if (!j || !Array.isArray(j.banners) || (S.banners && S.banners.length)) return;
      S.banners = j.banners; S.pinfo = j.products || {}; if (!EDIT) TXT = j.texts || {}; render();
    }).catch(() => {});
  }
```

---

## ส่วน C: `assets/checkout.js`

### C1. คำถามสมาชิกชุดเดียว 6 ข้อ (ตัดข้อซ้ำ)
รวม 4 ข้อเดิมตอนเปิดเว็บ (อายุ เพศ จังหวัด อาชีพ) กับ 5 ข้อตอนสั่งซื้อ ตัดข้อซ้ำออก:
อายุซ้ำ, อาชีพซ้ำ, จังหวัดใช้ "พื้นที่อาศัยหลัก" แทน (จังหวัดจริงได้จากที่อยู่จัดส่งอยู่แล้ว) เหลือข้อที่ไม่ซ้ำคือเพศ

ค้นหา
```js
    { key: 'job', label: 'อาชีพ',
```
เพิ่ม **ก่อน** บรรทัดนั้น
```js
    { key: 'gender', label: 'เพศ', options: ['หญิง', 'ชาย', 'LGBTQ+', 'ไม่ระบุ'] },
```

> **สำคัญ:** ถ้าชีตหลังบ้านมีรายการคำถามสมาชิก (ที่ส่งมาเป็น `profileOptions`) เว็บจะใช้ชุดในชีตแทนชุดในโค้ด ให้เพิ่มข้อ "เพศ" ในชีตด้วย และเช็คว่าชีตไม่มีข้อซ้ำ
> คำตอบเก่าของลูกค้าที่เคยตอบชุด 4 ข้อ ระบบเติมให้อัตโนมัติอยู่แล้ว (ฟังก์ชัน `signupAnswers`) เพิ่มเพศให้เติมด้วย:

ค้นหา (ใน `signupAnswers`)
```js
    if (a.age) out.age = a.age;
```
แทนที่
```js
    if (a.age) out.age = a.age;
    if (a.gender) out.gender = a.gender;
```

### C2. เพิ่มคำสั่ง `requireMember` สำหรับปุ่มจองดีล
ค้นหา (ใน `var MeraCheckout = {`)
```js
    open: function (item) {
```
เพิ่ม **ก่อน** บรรทัดนั้น
```js
    // ตรวจสมาชิกก่อนทำอย่างอื่น (ใช้กับปุ่มจองดีล) · ยังไม่เป็นสมาชิก → หน้าสมัคร LINE → ข้อมูลสมาชิก → ทำต่อ
    requireMember: function (onReady, dealUrl) {
      return checkMember().then(function (ok) {
        if (ok) return onReady();
        S.afterMember = onReady; S.pendingDeal = dealUrl || '';
        show(); S.items = []; S.stack = []; S.view = ''; openGate();
      });
    },
```

### C3. สมัครเสร็จแล้วทำต่อทันที (ไม่ต้องผ่านหน้าต้อนรับ)
ค้นหา (ใน `saveProfile`)
```js
      S.needGate = false; S.stack = []; S.view = ''; go('welcome');
```
แทนที่
```js
      S.needGate = false; S.stack = []; S.view = '';
      if (S.afterMember) { var f = S.afterMember; S.afterMember = null; S.pendingDeal = ''; close(); f(); }
      else go('welcome');
```

### C4. ล็อกอิน LINE แล้วกลับมาจองดีลต่อ
ค้นหา (ใน `lineLogin`)
```js
      try { sessionStorage.setItem('mc_resume', JSON.stringify({ cart: S.cartMode, items: S.items })); } catch (e) {}
```
แทนที่
```js
      try { sessionStorage.setItem('mc_resume', JSON.stringify({ cart: S.cartMode, items: S.items, deal: S.pendingDeal || '' })); } catch (e) {}
```

ค้นหา (ใน `resumeAfterLogin`)
```js
    if (!r || !r.items || !r.items.length) return false;
```
แทนที่
```js
    if (r && r.deal) {
      var dt = 0;
      (function waitDeal() {
        if (CFG.testUserId || CFG.getIdToken() || dt++ > 40) return MeraCheckout.requireMember(function () { location.href = r.deal; }, r.deal);
        setTimeout(waitDeal, 250);
      })();
      return true;
    }
    if (!r || !r.items || !r.items.length) return false;
```

---

## ผลที่คาดไว้

| | ตอนนี้ | หลังแก้ |
|---|---|---|
| ลูกค้าใหม่เห็นสินค้าล่าสุด | 5–7 วินาที | ประมาณ 0.5 วินาที |
| ป๊อปอัปบังหน้าแรก | ขึ้นทันที รอ 3–9 วินาที | ไม่มี |
| คำถามที่ลูกค้าใหม่ตอบ | 4 + 5 ข้อ (ซ้ำ 2–3 ข้อ) | 6 ข้อ ครั้งเดียว |
| จองดีลโดยไม่เป็นสมาชิก | ได้ | ต้องสมัครก่อน (ครั้งแรกครั้งเดียว) |

ราคาและสต็อกในไฟล์อาจช้ากว่าชีตได้สูงสุดราว 10–15 นาที แต่เว็บดึงข้อมูลสดมาแทนที่ภายในไม่กี่วินาที และหน้า checkout ตรวจราคาและสต็อกกับระบบหลังบ้านทุกครั้งก่อนรับออเดอร์

## ทดสอบหลังขึ้นเว็บ

1. เปิดเว็บใน incognito บนมือถือ: เห็นสินค้าทันที ไม่มีป๊อปอัป
2. กด "ซื้อเลย" โดยยังไม่ล็อกอิน: สมัคร LINE → กลับมาที่สินค้าเดิม → ตอบ 6 ข้อ + ยอมรับนโยบาย → หน้าต้อนรับ → ที่อยู่ → ชำระเงิน
3. ล้างข้อมูลเว็บ แล้วกด "จองดีลผ่าน LINE": สมัคร LINE → ตอบ 6 ข้อ → ไปหน้าจองดีลทันที
4. กดจองดีลอีกครั้งด้วยบัญชีเดิม: ไปหน้าจองดีลเลย ไม่ถูกถามซ้ำ
5. เปิดลิงก์ LIFF จากแชท LINE: ล็อกอินอัตโนมัติ ไม่มีป๊อปอัปตอนเปิด
6. แก้ราคาสินค้า 1 ตัวในชีต รอ 10 นาที แล้วเปิด `meraofficial.co/data/catalog.json` ว่าราคาเปลี่ยนตาม

---

## รูปสำรองเมื่อรูปโหลดไม่ได้ (พ.ย. 2026)
ใส่สคริปต์สั้น ๆ ใน `<head>` ของ `index.html` และ `staging/index.html` (ใน zip): ถ้ารูปไหนโหลดไม่ได้ เช่น ไฟล์ใน Google Drive ไม่ได้เปิดแชร์ "Anyone with the link" จะสลับเป็นรูปสำรอง MERA สีชมพูแทนไอคอนรูปแตก
ไม่ได้แก้ `assets/app.*.js` (`brand.html` มีตัวจัดการรูปเสียของตัวเองอยู่แล้ว)

> **แก้เพิ่ม:** `assets/app.*.js` มีตัวจัดการรูปเสียอยู่แล้ว (ใน `boot()`) จึงเอาสคริปต์ใน `<head>` ที่เพิ่มไว้ด้านบนออก

---

## หน้าแอดมิน: รูปสินค้าและโลโก้แบรนด์ (พ.ย. 2026)
- `admin.html` → เมนูใหม่ "รูปสินค้าและโลโก้" อัปโหลดหลายรูป (ครอปจัตุรัสอัตโนมัติ หรือย่อเติมพื้นขาว) เรียงลำดับ ลบ บันทึก "กลับไปใช้รูปเดิม"
- `assets/app.*.js` → อ่าน `images` จาก content (`products['แบรนด์|ชื่อสินค้า']` = รายการรูป, `brands['แบรนด์']` = โลโก้) ใช้แทนรูปจากชีต/ฟอร์ม/รูปเดิมในเว็บ
- หลังบ้าน: `tools/apps-script/Web_Admin.gs` (เพิ่ม `adminImages`, `adminImageSave`, แท็บ Images ในชีต Mera Admin และส่ง `images` ไปกับ `content`) ต้องวางทับไฟล์ Web_Admin.gs ในโปรเจกต์ Apps Script "Inventory + GB" แล้ว Deploy → Manage deployments → แก้ deployment เดิม → New version (ห้ามสร้าง deployment ใหม่ ลิงก์จะเปลี่ยน)
- เพิ่ม: รูปแยกตามสี · หน้าแอดมินกด "แยกรูปตามสี" ใต้สินค้าที่มีหลายสี · เก็บเป็น Kind = color, Key = แบรนด์|ชื่อสินค้า|สี · ส่งไปหน้าเว็บเป็น `images.colors` · ลูกค้าเลือกสีไหนเห็นรูปของสีนั้นก่อน ตามด้วยรูปชุด "ทุกสี"

---

## ป้าย NEW สินค้าใหม่ (พ.ย. 2026)
- GitHub Actions (`pages.yml` ขั้น "Track first-seen dates") บันทึกวันที่สินค้าแต่ละตัวขึ้นเว็บครั้งแรกใน `data/new.json` (อ่านของเดิมจากเว็บแล้วเติมสินค้าใหม่ · ครั้งแรกใช้ `tools/new-seed.json` = สินค้าที่มีอยู่ก่อนเปิดใช้ ไม่ขึ้นป้าย)
- หน้าเว็บ (`NEW_DAYS = 14` ใน `assets/app.*.js`) ขึ้นป้าย NEW บนการ์ดสินค้า 14 วันนับจากวันที่ขึ้นเว็บ · ป้ายดีล / หมด สำคัญกว่า
- สินค้าผูกด้วย แบรนด์|ชื่อสินค้า → เปลี่ยนชื่อสินค้าในชีต = นับเป็นสินค้าใหม่
- เพิ่ม: ป้าย NEW รายสี · `data/new.json` เก็บ key แบรนด์|ชื่อสินค้า|สี ด้วย · สีใหม่ขึ้นป้าย NEW ที่ปุ่มสีในหน้าสินค้า และการ์ดสินค้าขึ้น NEW ถ้ามีสีใหม่
- ตั้งวันที่เองได้ใน `tools/new-manual.json` (ทับวันที่อัตโนมัติ) · ตอนนี้ตั้ง Narris Soft boston สี Yellow / Black Suede = 2026-11-10
- เพิ่ม: ตั้งป้าย NEW เองในหน้าแอดมิน (หน้า "รูปสินค้าและโลโก้" ทุกสินค้า/ทุกสี มีตัวเลือก NEW: อัตโนมัติ / แสดง 14 วันนับจากวันนี้ / ไม่แสดง) · เก็บในแท็บ New Tags ของชีต Mera Admin · ส่งไปหน้าเว็บเป็น `newTags` ทับค่าอัตโนมัติ · สินค้าที่ตั้ง "ไม่แสดง" ซ่อนป้ายของทุกสีด้วย · ต้อง Deploy Web_Admin.gs เวอร์ชันนี้

## ลิงก์โซเชียลมีเดีย (พ.ย. 2026)
- `SOCIAL` ใน `assets/app.*.js`: Instagram, TikTok, LINE OA · แสดงในเมนู (ใต้ "ติดต่อเรา") และท้ายหน้าแรก ("ติดตาม Mera") · แก้/เพิ่มลิงก์ที่ตัวแปรนี้

## ก๊อปรูปจาก Google Drive มาไว้บนเว็บ (พ.ย. 2026)
- อาการ: บางเครื่อง (เปิดจากลิงก์ใน IG) รูปสินค้าไม่ขึ้น · รูปทั้งหมดที่มาจากชีต/แอดมินเป็นลิงก์ Google Drive (lh3)
- GitHub Actions ขั้น "Mirror Google Drive images" ดาวน์โหลดรูป Drive ทุกรูปใน catalog.json / content.json เป็น `gimg/<id>-s` (กว้าง 400) และ `-l` (1200) + `data/gimg.json`
- หน้าเว็บ (`imgW` ใน `assets/app.*.js`) ใช้รูปจาก `gimg/` ถ้ามี · ไม่มี = ลิงก์ Drive เหมือนเดิม · `sw.js` เก็บ `gimg/` ไว้ในเครื่อง
- รูปจากฟอร์มที่ไม่ได้เปิดแชร์ ก๊อปไม่ได้ (ข้ามไป)

## ป๊อปอัปโปรตอนเข้าเว็บ + มีร่าท้อปอัพส่วนลดในแคมเปญ (5 ธ.ค. 2026)
- `assets/promo.df4d9624.js` + `img/promo-746c5bd49e54.jpg` (ใน zip) · ใส่ `<script>` ใน `index.html` ต่อจาก app.js
- โปสเตอร์ "ช้อปเลย ไม่ต้องรองาน SALE" (เต็มแผ่น) · ขึ้นวันละครั้งต่อเครื่อง · ปุ่ม ✕ / กดพื้นหลัง / Esc ปิด · กดโปสเตอร์หรือ "ช้อปเลย" = ไปส่วนสินค้าทั้งหมด
- ขึ้นเฉพาะหน้าแรก ไม่ขึ้นเมื่อเปิดลิงก์ตรงเข้าสินค้า (?p=) / โหมดแอดมิน / มีหน้าล็อกอินหรือเมนูเปิดอยู่ · หายเองหลัง 15 ธ.ค. 2569 23:59
- โปรครั้งต่อไป: แก้ `PROMO` ในไฟล์ (id ใหม่ = ทุกคนเห็นใหม่) แล้วตั้งชื่อไฟล์ใหม่
- `tools/apps-script/Web_Campaign.gs`: คอลัมน์ `Funded By` ใน Campaign Entries (= Mera → มีร่าจ่ายส่วนลด) · `campMeraUnit_` · ไม่หักค่าบริการ/ไม่โชว์ในหน้าแบรนด์ · Web_Payout.gs (ใน Apps Script เท่านั้น) ใช้ `campMeraUnit_` คิดยอดให้แบรนด์จากราคาก่อนลด · บันทึกใน Apps Script แล้ว ต้อง Deploy New version

## ป้าย "ส่วนลดพิเศษ" สินค้าในแคมเปญ + ป๊อปอัปขึ้นทุกครั้งที่เปิดเว็บ (5 ธ.ค. 2026)
- `data/campaign.json` (ใน repo · Actions ก๊อปไป `_site/data/`): `{ name, end, skus: { SKU: ราคาก่อนลด } }` = CP-001 ทุกแถวที่มีร่าท้อปอัพ 15% (CE-0003…0020)
- `assets/app.4fa47c05.js` (ต่อจาก app.9ea67169.js): `CAMP` / `campOf` / `campCard` · การ์ดสินค้า = ป้ายชมพู "ส่วนลดพิเศษ -x%" ล่างซ้ายรูป + ราคาสีชมพู ขีดฆ่าราคาเต็ม (Original Price · ไม่มีใช้ราคาก่อนลด) · หน้าสินค้า = คูปองเล็ก "-x% | ส่วนลดพิเศษ · ถึง 15 ธ.ค. 2569" + pill "ประหยัดไป (ราคาเต็ม − ราคาตอนนี้)"
- ป้ายขึ้นเฉพาะเมื่อราคาจริงต่ำกว่าราคาก่อนลด และยังไม่เลย `end` (ถ้า campTick ยังไม่เปลี่ยนราคา / คืนราคาแล้ว ป้ายไม่ขึ้นเอง)
- แคมเปญถัดไป: แก้ `data/campaign.json`
- ป๊อปอัปโปร (`assets/promo.603c4275.js`): เปลี่ยนจากวันละครั้ง เป็นขึ้นทุกครั้งที่เปิดเว็บ/แอปใหม่ (sessionStorage)

## มีร่าท้อปอัพซ้อนบนแคมเปญของแบรนด์ (5 ธ.ค. 2026 · บันทึกใน Apps Script แล้ว)
- แบรนด์ส่งรุ่นที่มีร่าลดให้อยู่ (Funded By = Mera) เข้าแคมเปญเอง → ราคาขาย = ราคาที่แบรนด์ตั้ง − Fixed Discount % (15) ปัดลงลงท้าย 0/5 · มีร่าจ่ายส่วน 15% · แบรนด์ได้ราคาที่ตั้ง (ค่าบริการคิดจากราคานั้น)
- `campTick`: แถวแบรนด์ก่อน (`campApplyBrand_` / `campRestoreBrand_` คืนราคาแถวมีร่าก่อน) แล้ว `campMeraPass_` ขึ้นราคาแถวมีร่าใหม่จากราคาตอนนั้น · `campDecide_` ไม่แจ้งแบรนด์สำหรับแถวมีร่า
- แก้บั๊ก: `campSave_` เคยนับแถวมีร่าเป็นของแบรนด์ (แบรนด์กดส่ง = แถวมีร่าถูก Withdrawn) · Entry ID ใหม่ต่อจากเลขสูงสุดในชีต · หน้าแบรนด์เห็น "ราคาบนมีร่า" = ราคาก่อนมีร่าลด
- `campSales_` ยอด/ค่าบริการของแบรนด์ใช้ `campMeraUnit_` (ราคาที่แบรนด์ได้)
- ทดสอบ: test_campaign.js 102/102
- **ต้อง Deploy New version** (campSave_ ทำงานผ่านเว็บ) · campTick / onEdit ใช้โค้ดล่าสุดทันที
