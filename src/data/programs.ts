import { findCatalogExerciseById } from "@/data/exercises";
import type {
  DayExercise,
  ExerciseCategory,
  ProgramTemplate,
  WorkoutDay,
} from "@/types/workout";

function ex(
  catalogId: string,
  setsCount?: number,
  repsText?: string,
  override?: Partial<DayExercise>
): DayExercise {
  const item = findCatalogExerciseById(catalogId);
  const count = Math.max(1, Math.min(8, setsCount ?? item?.defaultSets ?? 3));
  const reps = repsText ?? item?.defaultReps ?? "8-10";
  const target = reps.includes("x") ? reps : `${reps} x ${count}`;
  const category: ExerciseCategory =
    override?.category ?? item?.category ?? "GYM";

  return {
    id: `${catalogId}-${Math.random().toString(36).slice(2, 7)}`,
    catalogId: item?.id,
    name: override?.name ?? item?.name ?? catalogId,
    category,
    target,
    setsCount: count,
    lastStat: override?.lastStat ?? "",
    weightVal:
      override?.weightVal ?? (category === "HOME" || category === "CORE" ? "0" : ""),
    repsVal: override?.repsVal ?? "",
    note: override?.note ?? item?.tip ?? "",
    completedSets: Array(count).fill(false),
  };
}

export const PROGRAM_TEMPLATES: ProgramTemplate[] = [
  {
    id: "jaokun_program",
    name: "Jaokun Program",
    subtitle: "4-Day Upper/Lower + Plyo & Core • เน้นบาส & แรงระเบิด",
    badge: "โปรแกรมตั้งต้น",
    days: [
      {
        id: "upper_a",
        code: "DAY 1",
        tabLabel: "Upper A",
        title: "Upper A",
        focus: "เน้นดันหลัก + หลังกลาง/บน + ไหล่ + Core",
        exercises: [
          ex("db_bench_press", 3, "8-10"),
          ex("seated_cable_row", 3, "8-10"),
          ex("chest_supported_row", 3, "10-12"),
          ex("db_shoulder_press", 3, "8-10"),
          ex("db_lateral_raise", 2, "12-15"),
          ex("face_pull", 3, "12-15"),
          ex("hanging_leg_raise", 2, "8-12"),
          ex("plank", 2, "30-45วิ"),
        ],
      },
      {
        id: "lower_a",
        code: "DAY 2",
        tabLabel: "Lower A + Plyo",
        title: "Lower A + Plyo",
        focus: "Plyometrics + ขาหลัก/ขาเดียว + Core",
        exercises: [
          ex("pogo_hops", 2, "15"),
          ex("box_jump", 3, "4-5"),
          ex("bb_back_squat", 3, "6-10"),
          ex("bulgarian_split_squat", 3, "ข้างละ 8"),
          ex("standing_calf_raise", 3, "12-15"),
          ex("russian_twist", 2, "ข้างละ 10"),
          ex("bird_dog", 2, "ข้างละ 10"),
        ],
      },
      {
        id: "upper_b",
        code: "DAY 3",
        tabLabel: "Upper B",
        title: "Upper B",
        focus: "ดึงปีกหลัง/หลังบน + ดันเสริม + แขน + Core",
        exercises: [
          ex("lat_pulldown", 3, "8-12"),
          ex("cable_high_row", 3, "10-12"),
          ex("pec_deck_fly", 3, "10-12"),
          ex("db_lateral_raise", 2, "12-15"),
          ex("db_curl", 2, "10-12"),
          ex("triceps_pushdown", 2, "10-12"),
          ex("cable_crunch", 2, "15-20"),
          ex("plank", 2, "30-45วิ"),
        ],
      },
      {
        id: "lower_b",
        code: "DAY 4",
        tabLabel: "Lower B + Plyo",
        title: "Lower B + Plyo",
        focus: "Plyometrics + แฮมสตริง/สะโพก/หน้าขา + Core",
        exercises: [
          ex("skater_bound", 2, "12-15"),
          ex("box_jump", 3, "4-5"),
          ex("rdl", 3, "8-10"),
          ex("leg_press", 2, "12-15"),
          ex("standing_calf_raise", 3, "12-15"),
          ex("hanging_leg_raise", 2, "8-12"),
          ex("bird_dog", 2, "ข้างละ 10"),
        ],
      },
    ],
  },
  {
    id: "home_bodyweight_3day",
    name: "Home Gym / Bodyweight",
    subtitle: "3 วันเล่นที่บ้าน · ดึงข้อ วิดพื้น ดัมเบลเบาๆ + ขา & Core",
    badge: "Home Gym",
    days: [
      {
        id: "home_push_core",
        code: "DAY 1",
        tabLabel: "ดัน & Core",
        title: "Home Push + Core",
        focus: "วิดพื้น + ไหล่ + หลังแขน + แกนกลางลำตัว",
        exercises: [
          ex("push_up", 3, "12-20"),
          ex("decline_push_up", 3, "10-15"),
          ex("pike_push_up", 3, "8-12"),
          ex("bench_dip", 2, "10-15"),
          ex("plank", 3, "30-45วิ"),
          ex("dead_bug", 2, "ข้างละ 10"),
        ],
      },
      {
        id: "home_pull_arms",
        code: "DAY 2",
        tabLabel: "ดึง & แขน",
        title: "Home Pull + Arms",
        focus: "ดึงข้อ / Inverted Row + ดัมเบลเบาๆ + สะบัก",
        exercises: [
          ex("pull_up", 3, "6-10"),
          ex("inverted_row", 3, "10-12"),
          ex("one_arm_db_row", 3, "ข้างละ 10-12", { category: "HOME" }),
          ex("prone_ytw", 3, "10-12"),
          ex("hammer_curl", 3, "10-12"),
          ex("side_plank", 2, "ข้างละ 30วิ"),
        ],
      },
      {
        id: "home_legs_plyo",
        code: "DAY 3",
        tabLabel: "ขา & Plyo",
        title: "Home Legs + Plyo & Core",
        focus: "ขาข้างเดียว + สะโพก/น่อง + กระโดด & Core",
        exercises: [
          ex("pogo_hops", 3, "15"),
          ex("broad_jump", 3, "4-5"),
          ex("bulgarian_split_squat", 3, "ข้างละ 8-10"),
          ex("goblet_squat", 3, "12-15"),
          ex("glute_bridge", 3, "ข้างละ 12"),
          ex("single_leg_calf_raise", 3, "ข้างละ 12-15"),
          ex("bird_dog", 2, "ข้างละ 10"),
        ],
      },
    ],
  },
  {
    id: "fullbody_3day",
    name: "Full Body 3 วัน (มือใหม่–กลาง)",
    subtitle: "ซ้อมทั้งตัวสัปดาห์ละ 3 วัน ฟื้นตัวดี เหมาะเริ่มต้นจริงจัง",
    badge: "ยอดนิยม",
    days: [
      {
        id: "fb_a",
        code: "DAY 1",
        tabLabel: "Full A",
        title: "Full Body A",
        focus: "ขา ดันอก ดึงหลัง ไหล่ แกนกลาง",
        exercises: [
          ex("goblet_squat", 3, "8-10", { category: "GYM" }),
          ex("db_bench_press", 3, "8-10"),
          ex("seated_cable_row", 3, "10-12"),
          ex("db_shoulder_press", 2, "10-12"),
          ex("plank", 3, "30-45วิ"),
        ],
      },
      {
        id: "fb_b",
        code: "DAY 2",
        tabLabel: "Full B",
        title: "Full Body B",
        focus: "ขา ดึงปีกหลัง อกบน แฮมสตริง แขน",
        exercises: [
          ex("leg_press", 3, "10-12"),
          ex("lat_pulldown", 3, "8-12"),
          ex("incline_db_press", 3, "10-12"),
          ex("db_rdl", 3, "10-12", { category: "GYM" }),
          ex("db_curl", 2, "10-12"),
          ex("triceps_pushdown", 2, "10-12"),
        ],
      },
      {
        id: "fb_c",
        code: "DAY 3",
        tabLabel: "Full C",
        title: "Full Body C",
        focus: "สะโพก อก หลังกลาง ไหล่ข้าง แกนกลาง",
        exercises: [
          ex("bb_hip_thrust", 3, "8-12"),
          ex("machine_chest_press", 3, "10-12"),
          ex("one_arm_db_row", 3, "ข้างละ 10-12"),
          ex("db_lateral_raise", 3, "12-15"),
          ex("cable_crunch", 3, "12-15"),
        ],
      },
    ],
  },
  {
    id: "upper_lower_4day",
    name: "Upper / Lower 4 วัน",
    subtitle: "บน-ล่างสลับกัน 4 วัน/สัปดาห์ สมดุลระหว่างแรงและขนาดกล้าม",
    badge: "ยอดนิยม",
    days: [
      {
        id: "ul_upper_a",
        code: "DAY 1",
        tabLabel: "Upper A",
        title: "Upper A (เน้นหนัก)",
        focus: "อก หลัง ไหล่ แขน",
        exercises: [
          ex("bb_bench_press", 4, "6-8"),
          ex("barbell_row", 4, "6-8"),
          ex("overhead_press", 3, "8-10"),
          ex("lat_pulldown", 3, "8-10"),
          ex("bb_curl", 2, "10-12"),
          ex("triceps_pushdown", 2, "10-12"),
        ],
      },
      {
        id: "ul_lower_a",
        code: "DAY 2",
        tabLabel: "Lower A",
        title: "Lower A (เน้นหนัก)",
        focus: "หน้าขา แฮมสตริง น่อง แกนกลาง",
        exercises: [
          ex("bb_back_squat", 4, "6-8"),
          ex("rdl", 3, "8-10"),
          ex("leg_press", 3, "10-12"),
          ex("lying_leg_curl", 3, "10-12"),
          ex("standing_calf_raise", 4, "12-15"),
          ex("hanging_leg_raise", 3, "10-12"),
        ],
      },
      {
        id: "ul_upper_b",
        code: "DAY 3",
        tabLabel: "Upper B",
        title: "Upper B (Hypertrophy)",
        focus: "อกบน หลังกลาง ไหล่ข้าง แขน",
        exercises: [
          ex("incline_db_press", 3, "8-12"),
          ex("seated_cable_row", 3, "10-12"),
          ex("db_shoulder_press", 3, "10-12"),
          ex("pull_up", 3, "6-10", { category: "GYM" }),
          ex("db_lateral_raise", 3, "12-15"),
          ex("hammer_curl", 3, "10-12", { category: "GYM" }),
          ex("overhead_triceps", 3, "10-12"),
        ],
      },
      {
        id: "ul_lower_b",
        code: "DAY 4",
        tabLabel: "Lower B",
        title: "Lower B (Hypertrophy)",
        focus: "แฮมสตริง ขาข้างเดียว ก้น น่อง",
        exercises: [
          ex("deadlift", 3, "5"),
          ex("hack_squat", 3, "8-12"),
          ex("bulgarian_split_squat", 3, "ข้างละ 8-10", { category: "GYM" }),
          ex("seated_leg_curl", 3, "10-12"),
          ex("bb_hip_thrust", 3, "8-12"),
          ex("standing_calf_raise", 4, "12-15"),
        ],
      },
    ],
  },
  {
    id: "ppl_3day",
    name: "Push / Pull / Legs 3 วัน",
    subtitle: "แบ่งกลุ่มท่าชัดเจน ดัน / ดึง / ขา + Core เหมาะเวลาจำกัด",
    badge: "ยอดนิยม",
    days: [
      {
        id: "ppl3_push",
        code: "DAY 1",
        tabLabel: "Push",
        title: "Push + Core",
        focus: "อก + ไหล่ + หลังแขน + Core",
        exercises: [
          ex("bb_bench_press", 3, "8-10"),
          ex("db_shoulder_press", 3, "8-10"),
          ex("db_lateral_raise", 3, "12-15"),
          ex("triceps_pushdown", 2, "10-12"),
          ex("cable_crunch", 2, "15-20"),
        ],
      },
      {
        id: "ppl3_pull",
        code: "DAY 2",
        tabLabel: "Pull",
        title: "Pull + Core",
        focus: "ปีกหลัง + หลังกลาง + ไหล่หลัง + หน้าแขน",
        exercises: [
          ex("lat_pulldown", 3, "8-12"),
          ex("seated_cable_row", 3, "8-10"),
          ex("face_pull", 3, "12-15"),
          ex("db_curl", 2, "10-12"),
          ex("hanging_leg_raise", 2, "8-12"),
        ],
      },
      {
        id: "ppl3_legs",
        code: "DAY 3",
        tabLabel: "Legs",
        title: "Legs + Core",
        focus: "ขาหลัก + แฮมสตริง + น่อง + Core",
        exercises: [
          ex("bb_back_squat", 3, "6-10"),
          ex("rdl", 3, "8-10"),
          ex("leg_press", 2, "10-12"),
          ex("standing_calf_raise", 3, "12-15"),
          ex("plank", 2, "30-45วิ"),
        ],
      },
    ],
  },
  {
    id: "ppl_6day",
    name: "Push / Pull / Legs 6 วัน",
    subtitle: "ซ้อมกล้ามเนื้อแต่ละส่วนสัปดาห์ละ 2 รอบ สำหรับคนที่มีเวลาซ้อมต่อเนื่อง",
    badge: "ระดับกลาง–สูง",
    days: [
      {
        id: "ppl6_push_a",
        code: "DAY 1",
        tabLabel: "Push A",
        title: "Push A",
        focus: "อกหลัก + ไหล่ + หลังแขน",
        exercises: [
          ex("bb_bench_press", 4, "6-8"),
          ex("overhead_press", 3, "8-10"),
          ex("incline_db_press", 3, "8-12"),
          ex("db_lateral_raise", 4, "12-15"),
          ex("triceps_pushdown", 3, "10-12"),
          ex("overhead_triceps", 3, "10-12"),
        ],
      },
      {
        id: "ppl6_pull_a",
        code: "DAY 2",
        tabLabel: "Pull A",
        title: "Pull A",
        focus: "หลังกว้าง + หลังกลาง + ไหล่หลัง + หน้าแขน",
        exercises: [
          ex("deadlift", 3, "5"),
          ex("pull_up", 4, "6-10", { category: "GYM" }),
          ex("seated_cable_row", 3, "8-12"),
          ex("face_pull", 3, "12-15"),
          ex("bb_curl", 3, "8-12"),
          ex("hammer_curl", 3, "10-12", { category: "GYM" }),
        ],
      },
      {
        id: "ppl6_legs_a",
        code: "DAY 3",
        tabLabel: "Legs A",
        title: "Legs A",
        focus: "หน้าขา + แฮมสตริง + น่อง + Core",
        exercises: [
          ex("bb_back_squat", 4, "6-8"),
          ex("rdl", 3, "8-10"),
          ex("leg_press", 3, "10-12"),
          ex("lying_leg_curl", 3, "10-12"),
          ex("standing_calf_raise", 4, "12-15"),
          ex("cable_crunch", 3, "12-15"),
        ],
      },
      {
        id: "ppl6_push_b",
        code: "DAY 4",
        tabLabel: "Push B",
        title: "Push B",
        focus: "ไหล่ + อกบน + หลังแขน",
        exercises: [
          ex("db_shoulder_press", 4, "8-10"),
          ex("incline_bb_press", 3, "8-10"),
          ex("pec_deck_fly", 3, "12-15"),
          ex("cable_lateral_raise", 4, "12-15"),
          ex("skull_crusher", 3, "10-12"),
          ex("chest_dip", 3, "8-12"),
        ],
      },
      {
        id: "ppl6_pull_b",
        code: "DAY 5",
        tabLabel: "Pull B",
        title: "Pull B",
        focus: "หลังหนา + ปีกหลัง + ไหล่หลัง + หน้าแขน",
        exercises: [
          ex("barbell_row", 4, "6-10"),
          ex("lat_pulldown", 3, "10-12"),
          ex("one_arm_db_row", 3, "ข้างละ 10-12"),
          ex("reverse_pec_deck", 3, "12-15"),
          ex("db_curl", 3, "10-12"),
          ex("cable_curl", 3, "12-15"),
        ],
      },
      {
        id: "ppl6_legs_b",
        code: "DAY 6",
        tabLabel: "Legs B",
        title: "Legs B",
        focus: "ก้น + หน้าขา + แฮมสตริง + น่อง",
        exercises: [
          ex("bb_hip_thrust", 3, "8-12"),
          ex("hack_squat", 3, "8-12"),
          ex("seated_leg_curl", 3, "10-12"),
          ex("walking_lunge", 3, "ข้างละ 10-12", { category: "GYM" }),
          ex("standing_calf_raise", 4, "12-15"),
          ex("hanging_leg_raise", 3, "10-12"),
        ],
      },
    ],
  },
];

export function cloneProgramDays(days: WorkoutDay[]): WorkoutDay[] {
  return days.map((d) => ({
    ...d,
    exercises: d.exercises.map((e) => ({
      ...e,
      id: `${e.catalogId || "ex"}-${Math.random().toString(36).slice(2, 7)}`,
      completedSets: Array(Math.max(1, e.setsCount || 3)).fill(false),
    })),
  }));
}

export function getProgramTemplateById(
  id: string
): ProgramTemplate | undefined {
  return PROGRAM_TEMPLATES.find((p) => p.id === id);
}
