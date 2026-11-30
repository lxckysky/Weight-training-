# Wat-Weight

เว็บแอปบันทึกการฝึกเวทเทรนนิ่งและบอดี้เวทแบบ **Local-First + Full User Account** ออกแบบมาให้ใช้งานบน iPhone Safari / PWA ได้ลื่นไหล (รองรับ `safe-area-inset` เต็มรูปแบบ) พร้อมระบบบัญชีผู้ใช้และฐานข้อมูลแยกส่วนบน **Supabase (Auth + RLS)** สำหรับซิงก์ข้ามคอมพิวเตอร์และมือถืออัตโนมัติ

## ฟีเจอร์หลัก
- **โปรแกรมตั้งต้น & โปรแกรมแนะนำ:**
  - `Jaokun Program` (4-Day Upper/Lower + Plyo & Core • เน้นบาส & แรงระเบิด)
  - `Home Gym / Bodyweight` (3 วันเล่นที่บ้าน: ดึงข้อ วิดพื้น ดัมเบลเบาๆ + Core)
  - โปรแกรมยอดนิยม: Full Body 3 วัน, Upper / Lower 4 วัน, Push / Pull / Legs 3 วัน และ Push / Pull / Legs 6 วัน
- **สร้างตารางเอง, เก็บหลายโปรแกรม & นำเข้าจาก AI JSON:**
  - เก็บโปรแกรมของตัวเองหลายโปรแกรมไว้สลับใช้งานได้ (`โปรแกรมของฉัน`)
  - มีคู่มือ + Prompt Template สำหรับให้ AI (ChatGPT / Gemini / Claude) สร้างตารางเป็น JSON แล้ววางนำเข้าได้ทันที
- **แยก Gym / Home (Bodyweight) / Core + สลับท่าแทนกันได้:** ค้นหาและกรองท่าได้ง่าย พร้อมปุ่ม **สลับท่า** (เช่น `Seated Cable Row` ↔ `One-Arm Dumbbell Row` ↔ `Inverted Row`)
- **Full User Account (Supabase Auth + Relational RLS):**
  - ล็อกอินด้วยอีเมล & รหัสผ่าน เพื่อแยกข้อมูล `profiles`, `user_programs`, `workout_logs`, `body_weights` ด้วย Row Level Security (`auth.uid() = user_id`)
  - ใช้งานแบบออฟไลน์ในยิมได้ทันทีผ่าน `localStorage` และซิงก์อัตโนมัติเมื่อออนไลน์
- **ประวัติ & สถิติย้อนหลัง:** สรุป Volume, เซ็ตต่อกล้ามเนื้อ, กราฟพัฒนาการ e1RM, ส่งออก CSV และ **แก้ไข/ลบรายการย้อนหลัง** ที่บันทึกผิดได้

## การตั้งค่า Supabase + Vercel
1. สร้างโปรเจกต์บน [Supabase](https://supabase.com) แล้วนำสคริปต์ใน [`supabase/schema.sql`](./supabase/schema.sql) ไปรันใน **SQL Editor**
2. *(แนะนำ)* ใน Supabase **Authentication → Providers → Email** สามารถเลือกปิด **Confirm email** หากต้องการให้ผู้ใช้ใหม่สมัครแล้วเข้าใช้งานได้ทันทีโดยไม่ต้องรอกดลิงก์ยืนยันอีเมล
3. คัดลอก `.env.example` เป็น `.env.local` (หรือตั้งค่า Environment Variables บน **Vercel**):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. รันพัฒนาในเครื่อง:
   ```bash
   npm install
   npm run dev
   ```

---
Powered by **Sasawat Jitsa-ard**, Major Computer Science, Chulalongkorn University  
GitHub: https://github.com/lxckysky/Weight-training-
