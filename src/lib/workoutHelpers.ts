import type { WorkoutSessionLog } from "@/types/workout";

export function parseNum(val: unknown): number {
  const n = parseFloat(String(val ?? ""));
  return Number.isFinite(n) ? n : 0;
}

export function calcE1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  return weightKg * (1 + reps / 30);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
}

export function formatDateTimeTh(iso: string | null): string {
  if (!iso) return "ยังไม่เคยซิงก์";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatSecondsClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins < 10 ? "0" : ""}${mins}:${rem < 10 ? "0" : ""}${rem}`;
}

export interface LastLoggedStat {
  weight: number;
  reps: number;
  text: string;
}

export function getLastLoggedStat(
  history: WorkoutSessionLog[],
  exerciseName: string
): LastLoggedStat | null {
  const cleanTarget = exerciseName.trim().toLowerCase();
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const session = history[i];
    for (let j = 0; j < session.items.length; j += 1) {
      const it = session.items[j];
      if (
        it.name.trim().toLowerCase() === cleanTarget &&
        (it.weight > 0 || it.reps > 0)
      ) {
        const wLabel = it.weight > 0 ? `${it.weight} kg` : "BW";
        return {
          weight: it.weight,
          reps: it.reps,
          text: `${wLabel} x ${it.reps} · ${formatShortDate(session.date)}`,
        };
      }
    }
  }
  return null;
}

export function exportHistoryToCsv(history: WorkoutSessionLog[]): void {
  const rows: (string | number)[][] = [
    [
      "date",
      "program",
      "day",
      "exercise",
      "category",
      "weight_kg",
      "reps",
      "sets_done",
      "sets_total",
      "e1rm",
    ],
  ];

  history.forEach((session) => {
    session.items.forEach((it) => {
      rows.push([
        session.date.slice(0, 10),
        session.program,
        session.day,
        it.name,
        it.category || "GYM",
        it.weight,
        it.reps,
        it.sets,
        it.setsTotal,
        calcE1rm(it.weight, it.reps).toFixed(1),
      ]);
    });
  });

  const csv =
    "\ufeff" +
    rows
      .map((r) =>
        r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `wat-weight-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const AI_JSON_EXAMPLE = `{
  "programName": "My 3-Day Hybrid Plan",
  "subtitle": "เวทยิม + บอดี้เวท + Core 3 วัน/สัปดาห์",
  "days": [
    {
      "code": "DAY 1",
      "tabLabel": "Upper",
      "title": "Upper Body",
      "focus": "อก หลัง ไหล่ + Core",
      "exercises": [
        {
          "name": "Dumbbell Bench Press (อก)",
          "category": "GYM",
          "setsCount": 3,
          "target": "8-10 x 3",
          "note": "คุมสะบักแนบเบาะ"
        },
        {
          "name": "One-Arm Dumbbell Row (หลังกลาง)",
          "category": "GYM",
          "setsCount": 3,
          "target": "ข้างละ 8-10 x 3",
          "note": "ดึงศอกเข้าสะโพก"
        },
        {
          "name": "Plank / Forearm Plank (แกนกลาง)",
          "category": "CORE",
          "setsCount": 3,
          "target": "30-45วิ x 3",
          "note": "เกร็งท้องและก้น"
        }
      ]
    }
  ]
}`;

export const AI_PROMPT_TEMPLATE = `ช่วยออกแบบตารางออกกำลังกายให้หน่อย โดยตอบกลับเป็น JSON ล้วน (ห้ามมีข้อความอื่นนอกโค้ด JSON) ตามโครงสร้างของแอป Wat-Weight ด้านล่างนี้:

ข้อมูลของฉัน:
- เป้าหมาย: [เช่น เพิ่มกล้ามเนื้อ / ลดไขมัน / แรงระเบิดสำหรับบาส]
- สถานที่ & อุปกรณ์: [เช่น เข้าฟิตเนส / เล่นที่บ้านมีดัมเบล 1 คู่ + บาร์โหน]
- จำนวนวันต่อสัปดาห์: [เช่น 3 หรือ 4 วัน]
- ข้อจำกัด/จุดที่อยากเน้น: [เช่น ไม่เจ็บเข่า เน้นหลังบนและ Core]

กติกา JSON:
1. "category" ใช้ได้เฉพาะ "GYM", "HOME", หรือ "CORE"
2. "setsCount" เป็นตัวเลขจำนวนเต็ม (เช่น 3 หรือ 4)
3. "target" เป็นข้อความ เช่น "8-10 x 3" หรือ "30-45วิ x 3"

รูปแบบ JSON:
${AI_JSON_EXAMPLE}`;
