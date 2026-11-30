# Wat-Weight

เว็บแอปบันทึกการฝึกเวทเทรนนิ่งและบอดี้เวทแบบ **Local-First** ออกแบบมาให้ใช้งานบน iPhone Safari / PWA ได้ลื่นไหล (รองรับ `safe-area-inset` เต็มรูปแบบ) พร้อมระบบ **Sync Code / Room Key + Optional PIN** เชื่อมต่อ **Supabase** สำหรับซิงก์ข้ามคอมพิวเตอร์และมือถือ

## ฟีเจอร์หลัก
- **โปรแกรมแนะนำ & Jaokun Program:**
  - `Jaokun Program` (4-Day Upper/Lower + Plyo & Core • เน้นบาส & แรงระเบิด) เป็นโปรแกรมตั้งต้น
  - `Home Gym / Bodyweight` (3 วันเล่นที่บ้าน: ดึงข้อ วิดพื้น ดัมเบลเบาๆ + Core)
  - โปรแกรมยอดนิยม: Full Body 3 วัน, Upper / Lower 4 วัน, Push / Pull / Legs 3 วัน และ Push / Pull / Legs 6 วัน
- **สร้างตารางเอง & นำเข้าจาก AI JSON:** มีคู่มือ + Prompt Template สำหรับให้ AI (ChatGPT / Gemini / Claude) สร้างตารางเป็น JSON แล้ววางนำเข้าได้ทันที
- **แยก Gym / Home (Bodyweight) / Core + สลับท่าแทนกันได้:** ค้นหาและกรองท่าได้ง่าย พร้อมปุ่ม **สลับท่าที่เล่นแทนกันได้** (เช่น `Seated Cable Row` ↔ `One-Arm Dumbbell Row` ↔ `Inverted Row`)
- **Local-First + Multi-User Sync (Supabase):** ใช้งานออฟไลน์ในยิมได้ทันทีผ่าน `localStorage` และซิงก์ข้ามเครื่องด้วย Room Key + PIN ผ่าน Next.js API Routes
- **ประวัติ & สถิติย้อนหลัง:** สรุป Volume, เซ็ตต่อกล้ามเนื้อ, กราฟพัฒนาการ e1RM, ส่งออก CSV และ **แก้ไข/ลบรายการย้อนหลัง** ที่บันทึกผิดได้

## การตั้งค่า Supabase + Vercel
1. สร้างโปรเจกต์บน [Supabase](https://supabase.com) แล้วนำสคริปต์ใน [`supabase/schema.sql`](./supabase/schema.sql) ไปรันใน **SQL Editor**
2. คัดลอก `.env.example` เป็น `.env.local` (หรือตั้งค่า Environment Variables บน **Vercel**):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `WAT_WEIGHT_SYNC_SECRET` (ตั้งข้อความสุ่มสำหรับแฮช Room Key)
3. รันพัฒนาในเครื่อง:
   ```bash
   npm install
   npm run dev
   ```
4. Deploy ขึ้น **Vercel**: เชื่อมต่อ GitHub Repository นี้บน Vercel และใส่ Environment Variables 3 ตัวด้านบน

---
Powered by **Sasawat Jitsa-ard**, Major Computer Science, Chulalongkorn University  
GitHub: https://github.com/lxckysky/Weight-training-
