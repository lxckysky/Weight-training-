import Link from "next/link";
import { AppFooter } from "@/components/AppFooter";

export const metadata = {
  title: "Privacy Policy • Wat-Weight",
  description: "นโยบายความเป็นส่วนตัวของแอปพลิเคชัน Wat-Weight",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 text-ink-primary">
      <div className="rounded-2xl border border-paper-line bg-paper-card p-6 shadow-[0_1px_2px_rgba(22,22,21,0.04)] space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-paper-line pb-3">
          <h1 className="text-xl font-extrabold tracking-tight">
            Privacy Policy · Wat-Weight
          </h1>
          <Link
            href="/"
            className="rounded-xl border border-paper-lineStrong bg-paper-bg px-3 py-1.5 text-xs font-extrabold text-ink-primary hover:border-court"
          >
            กลับหน้าหลัก
          </Link>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-ink-secondary">
          <p>
            <strong className="text-ink-primary">Wat-Weight</strong>{" "}
            เป็นเว็บแอปสำหรับบันทึกตารางการฝึกเวทเทรนนิ่ง บอดี้เวท และสถิติย้อนหลัง
          </p>
          <h2 className="pt-1 text-sm font-extrabold text-ink-primary">
            1. ข้อมูลที่เราจัดเก็บ
          </h2>
          <p>
            เมื่อคุณเข้าสู่ระบบด้วย Google หรืออีเมล ระบบจะจัดเก็บเฉพาะอีเมล ชื่อแสดงผล
            ตารางซ้อม ประวัติการออกกำลังกาย และน้ำหนักตัวที่คุณบันทึกไว้ในฐานข้อมูล
            Supabase ของคุณเอง (ป้องกันด้วย Row Level Security เฉพาะเจ้าของบัญชี)
          </p>
          <h2 className="pt-1 text-sm font-extrabold text-ink-primary">
            2. การใช้งานแบบออฟไลน์ (Local-First)
          </h2>
          <p>
            ข้อมูลการซ้อมจะถูกบันทึกไว้ในเบราว์เซอร์ของคุณ (localStorage)
            เพื่อให้ใช้งานได้แม้ไม่มีสัญญาณอินเทอร์เน็ต
          </p>
          <h2 className="pt-1 text-sm font-extrabold text-ink-primary">
            3. การเปิดเผยหรือลบข้อมูล
          </h2>
          <p>
            เราไม่จำหน่ายหรือส่งต่อข้อมูลส่วนตัวของคุณให้บุคคลภายนอก
            คุณสามารถส่งออกข้อมูล (JSON/CSV) หรือติดต่อผู้พัฒนาผ่าน GitHub Repository
            ด้านล่างเพื่อขอลบบัญชีได้ตลอดเวลา
          </p>
        </div>

        <AppFooter />
      </div>
    </main>
  );
}
