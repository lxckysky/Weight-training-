import { findCatalogExerciseByName } from "@/data/exercises";
import { cloneProgramDays, PROGRAM_TEMPLATES } from "@/data/programs";
import type {
  DayExercise,
  ExerciseCategory,
  HistoryItem,
  QuickWeightEntry,
  WatWeightState,
  WorkoutDay,
  WorkoutSessionLog,
} from "@/types/workout";

export const STORAGE_KEY = "wat_weight_state_v1";
const LEGACY_STORAGE_KEY = "hoopslift_editorial_v3";

export function generateRoomKey(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () =>
    Array.from({ length: 4 }, () =>
      chars.charAt(Math.floor(Math.random() * chars.length))
    ).join("");
  return `WAT-${block()}-${block()}`;
}

export function inferCategory(
  rawCat: unknown,
  name: string
): ExerciseCategory {
  if (rawCat === "GYM" || rawCat === "HOME" || rawCat === "CORE") {
    return rawCat;
  }
  const matched = findCatalogExerciseByName(name);
  if (matched) return matched.category;
  const lower = name.toLowerCase();
  if (
    lower.includes("plank") ||
    lower.includes("crunch") ||
    lower.includes("dead bug") ||
    lower.includes("bird dog") ||
    lower.includes("leg raise") ||
    lower.includes("russian twist") ||
    lower.includes("core")
  ) {
    return "CORE";
  }
  if (rawCat === "HOME") return "HOME";
  return "GYM";
}

export function sanitizeExercises(rawList: unknown): DayExercise[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((raw, idx) => {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<
      string,
      unknown
    >;
    const name = String(item.name || `Exercise ${idx + 1}`).trim();
    const setsCount = Math.max(
      1,
      Math.min(8, Number(item.setsCount) || 3)
    );
    const category = inferCategory(item.category ?? item.env, name);
    const matched = findCatalogExerciseByName(name);
    const completedRaw = Array.isArray(item.completedSets)
      ? item.completedSets
      : [];
    const completedSets = Array.from({ length: setsCount }, (_, i) =>
      Boolean(completedRaw[i])
    );

    return {
      id:
        typeof item.id === "string" && item.id.trim()
          ? item.id
          : `ex-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      catalogId:
        typeof item.catalogId === "string" ? item.catalogId : matched?.id,
      name,
      category,
      target:
        typeof item.target === "string" && item.target.trim()
          ? item.target.trim()
          : `8-10 x ${setsCount}`,
      setsCount,
      lastStat: typeof item.lastStat === "string" ? item.lastStat : "",
      weightVal:
        item.weightVal !== undefined && item.weightVal !== null
          ? String(item.weightVal)
          : category === "HOME" || category === "CORE"
            ? "0"
            : "",
      repsVal:
        item.repsVal !== undefined && item.repsVal !== null
          ? String(item.repsVal)
          : "",
      note: typeof item.note === "string" ? item.note : "",
      completedSets,
    };
  });
}

export function sanitizeDays(
  rawDays: unknown,
  fallbackDays: WorkoutDay[]
): WorkoutDay[] {
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    return cloneProgramDays(fallbackDays);
  }
  return rawDays.map((raw, idx) => {
    const d = (raw && typeof raw === "object" ? raw : {}) as Record<
      string,
      unknown
    >;
    return {
      id:
        typeof d.id === "string" && d.id.trim()
          ? d.id
          : `day-${idx + 1}-${Math.random().toString(36).slice(2, 5)}`,
      code:
        typeof d.code === "string" && d.code.trim()
          ? d.code
          : `DAY ${idx + 1}`,
      tabLabel:
        typeof d.tabLabel === "string" && d.tabLabel.trim()
          ? d.tabLabel
          : `Day ${idx + 1}`,
      title:
        typeof d.title === "string" && d.title.trim()
          ? d.title
          : `Day ${idx + 1}`,
      focus: typeof d.focus === "string" ? d.focus : "",
      exercises: sanitizeExercises(d.exercises),
    };
  });
}

export function sanitizeHistory(rawHistory: unknown): WorkoutSessionLog[] {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory.slice(-400).map((raw, idx) => {
    const h = (raw && typeof raw === "object" ? raw : {}) as Record<
      string,
      unknown
    >;
    const rawItems = Array.isArray(h.items) ? h.items : [];
    const items: HistoryItem[] = rawItems.map((itRaw, j) => {
      const it = (itRaw && typeof itRaw === "object"
        ? itRaw
        : {}) as Record<string, unknown>;
      const name = String(it.name || "");
      return {
        id:
          typeof it.id === "string" && it.id.trim()
            ? it.id
            : `hist-it-${idx}-${j}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        category: inferCategory(it.category, name),
        weight: Math.max(0, Number(it.weight) || 0),
        reps: Math.max(0, Number(it.reps) || 0),
        sets: Math.max(0, Number(it.sets) || 0),
        setsTotal: Math.max(1, Number(it.setsTotal) || 3),
      };
    });

    const computedVol = items.reduce(
      (sum, it) => sum + it.weight * it.reps * it.sets,
      0
    );

    const parsedDate =
      typeof h.date === "string" && !Number.isNaN(new Date(h.date).getTime())
        ? h.date
        : new Date().toISOString();

    return {
      id:
        h.id !== undefined && h.id !== null
          ? String(h.id)
          : `sess-${Date.now()}-${idx}`,
      date: parsedDate,
      day: String(h.day || "Workout"),
      program: String(h.program || "Wat-Weight"),
      volume: Math.round(
        typeof h.volume === "number" && Number.isFinite(h.volume)
          ? h.volume
          : computedVol
      ),
      note: typeof h.note === "string" ? h.note : undefined,
      items,
    };
  });
}

export function sanitizeQuickWeights(raw: unknown): QuickWeightEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry, idx) => {
      const w = (entry && typeof entry === "object" ? entry : {}) as Record<
        string,
        unknown
      >;
      const num = parseFloat(String(w.weight ?? ""));
      if (!Number.isFinite(num) || num <= 0) return null;
      const dateStr =
        typeof w.date === "string" && !Number.isNaN(new Date(w.date).getTime())
          ? w.date
          : new Date().toISOString();
      return {
        id:
          typeof w.id === "string" && w.id
            ? w.id
            : `bw-${Date.now()}-${idx}`,
        weight: Number(num.toFixed(1)),
        note: typeof w.note === "string" ? w.note : "",
        date: dateStr,
      };
    })
    .filter((x): x is QuickWeightEntry => x !== null)
    .slice(0, 120);
}

export function createDefaultState(): WatWeightState {
  const defaultProgram = PROGRAM_TEMPLATES[0];
  const days = cloneProgramDays(defaultProgram.days);
  return {
    version: 1,
    profile: {
      displayName: "",
      heightCm: null,
      targetWeightKg: null,
      goalNote: "บันทึกน้ำหนัก ซ้อมสม่ำเสมอ โฟกัสฟอร์มและพัฒนาการ",
    },
    programId: defaultProgram.id,
    programName: defaultProgram.name,
    programSubtitle: defaultProgram.subtitle,
    showProgramSetup: false,
    activeDayId: days[0]?.id || "upper_a",
    editRoutineMode: false,
    categoryFilter: "ALL",
    weightDrawerOpen: false,
    quickWeights: [],
    days,
    history: [],
    syncMeta: {
      roomKey: "",
      hasPin: false,
      lastSyncedAt: null,
      lastModifiedAt: new Date().toISOString(),
    },
  };
}

export function sanitizeFullState(raw: unknown): WatWeightState {
  const def = createDefaultState();
  if (!raw || typeof raw !== "object") return def;
  const obj = raw as Record<string, unknown>;

  // Support both new `days` format and legacy `workouts.gym` format
  const rawDays = Array.isArray(obj.days)
    ? obj.days
    : obj.workouts &&
        typeof obj.workouts === "object" &&
        Array.isArray((obj.workouts as Record<string, unknown>).gym)
      ? (obj.workouts as Record<string, unknown>).gym
      : null;

  const days = sanitizeDays(rawDays, def.days);
  const rawActiveId =
    typeof obj.activeDayId === "string" ? obj.activeDayId : "";
  const activeDayId = days.some((d) => d.id === rawActiveId)
    ? rawActiveId
    : days[0]?.id || def.activeDayId;

  const rawProfile = (
    obj.profile && typeof obj.profile === "object" ? obj.profile : {}
  ) as Record<string, unknown>;

  const rawSync = (
    obj.syncMeta && typeof obj.syncMeta === "object" ? obj.syncMeta : {}
  ) as Record<string, unknown>;

  const programId =
    typeof obj.programId === "string" && obj.programId.trim()
      ? obj.programId === "hoops_4day"
        ? "jaokun_program"
        : obj.programId
      : def.programId;

  const programName =
    typeof obj.programName === "string" && obj.programName.trim()
      ? obj.programName === "HoopsLift 4-Day"
        ? "Jaokun Program"
        : obj.programName.trim()
      : def.programName;

  const catFilter =
    obj.categoryFilter === "GYM" ||
    obj.categoryFilter === "HOME" ||
    obj.categoryFilter === "CORE"
      ? obj.categoryFilter
      : "ALL";

  return {
    version: 1,
    profile: {
      displayName:
        typeof rawProfile.displayName === "string"
          ? rawProfile.displayName
          : "",
      heightCm:
        typeof rawProfile.heightCm === "number" && rawProfile.heightCm > 0
          ? rawProfile.heightCm
          : null,
      targetWeightKg:
        typeof rawProfile.targetWeightKg === "number" &&
        rawProfile.targetWeightKg > 0
          ? rawProfile.targetWeightKg
          : null,
      goalNote:
        typeof rawProfile.goalNote === "string" && rawProfile.goalNote.trim()
          ? rawProfile.goalNote
          : def.profile.goalNote,
    },
    programId,
    programName,
    programSubtitle:
      typeof obj.programSubtitle === "string" && obj.programSubtitle.trim()
        ? obj.programSubtitle
        : def.programSubtitle,
    showProgramSetup:
      obj.showProgramSetup !== undefined
        ? Boolean(obj.showProgramSetup)
        : false,
    activeDayId,
    editRoutineMode: Boolean(obj.editRoutineMode),
    categoryFilter: catFilter,
    weightDrawerOpen: Boolean(obj.weightDrawerOpen),
    quickWeights: sanitizeQuickWeights(obj.quickWeights),
    days,
    history: sanitizeHistory(obj.history),
    syncMeta: {
      roomId: typeof rawSync.roomId === "string" ? rawSync.roomId : undefined,
      roomKey: typeof rawSync.roomKey === "string" ? rawSync.roomKey : "",
      hasPin: Boolean(rawSync.hasPin),
      sessionToken:
        typeof rawSync.sessionToken === "string"
          ? rawSync.sessionToken
          : undefined,
      lastSyncedAt:
        typeof rawSync.lastSyncedAt === "string" ? rawSync.lastSyncedAt : null,
      lastModifiedAt:
        typeof rawSync.lastModifiedAt === "string"
          ? rawSync.lastModifiedAt
          : new Date().toISOString(),
    },
  };
}

export function loadLocalState(): WatWeightState {
  if (typeof window === "undefined") return createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizeFullState(JSON.parse(raw));
    }
    // Auto-migrate from legacy index.html localStorage key if found
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const migrated = sanitizeFullState(JSON.parse(legacyRaw));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Fall back to default state on malformed storage
  }
  return createDefaultState();
}

export function saveLocalState(state: WatWeightState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface ParsedProgramImport {
  mode: "full_state" | "program_only";
  statePatch?: WatWeightState;
  programName?: string;
  programSubtitle?: string;
  days?: WorkoutDay[];
}

export function parseImportedJson(rawText: string): ParsedProgramImport {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("รูปแบบ JSON ไม่ถูกต้อง");
  }

  // Case 1: Full Wat-Weight backup or legacy HoopsLift backup
  if (
    parsed.version === 1 &&
    Array.isArray(parsed.days) &&
    Array.isArray(parsed.history)
  ) {
    return {
      mode: "full_state",
      statePatch: sanitizeFullState(parsed),
    };
  }
  if (
    parsed.workouts &&
    typeof parsed.workouts === "object" &&
    Array.isArray((parsed.workouts as Record<string, unknown>).gym)
  ) {
    return {
      mode: "full_state",
      statePatch: sanitizeFullState(parsed),
    };
  }

  // Case 2: AI-generated or shared Program-only JSON ({ programName, days: [...] })
  if (Array.isArray(parsed.days) && parsed.days.length > 0) {
    const days = sanitizeDays(parsed.days, []);
    return {
      mode: "program_only",
      programName:
        typeof parsed.programName === "string" && parsed.programName.trim()
          ? parsed.programName.trim()
          : "AI Custom Program",
      programSubtitle:
        typeof parsed.subtitle === "string"
          ? parsed.subtitle.trim()
          : typeof parsed.programSubtitle === "string"
            ? parsed.programSubtitle.trim()
            : "โปรแกรมที่นำเข้าจาก JSON",
      days,
    };
  }

  throw new Error("ไม่พบฟิลด์ days หรือโครงสร้างโปรแกรมที่รองรับใน JSON");
}
