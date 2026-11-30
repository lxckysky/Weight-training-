"use client";

import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Dumbbell,
  History,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
  UserCheck,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccountModal } from "@/components/AccountModal";
import { AppFooter } from "@/components/AppFooter";
import { CategoryBadge } from "@/components/CategoryBadge";
import { DayBuilderModal } from "@/components/DayBuilderModal";
import { ExerciseModal } from "@/components/ExerciseModal";
import { HistoryAndStatsView } from "@/components/HistoryAndStatsView";
import { ProgramSetupView } from "@/components/ProgramSetupView";
import { RestTimerBar } from "@/components/RestTimerBar";
import { cloneProgramDays, getProgramTemplateById } from "@/data/programs";
import {
  deleteBodyWeightCloud,
  deleteProgramCloud,
  deleteWorkoutLogCloud,
  pullFullAccountFromCloud,
  upsertBodyWeightCloud,
  upsertProfileCloud,
  upsertProgramCloud,
  upsertWorkoutLogCloud,
} from "@/lib/cloudSync";
import {
  createDefaultState,
  loadLocalState,
  parseImportedJson,
  saveLocalState,
} from "@/lib/storage";
import {
  calcE1rm,
  formatSecondsClock,
  getLastLoggedStat,
  parseNum,
} from "@/lib/workoutHelpers";
import type {
  CatalogExercise,
  DayExercise,
  ExerciseCategory,
  ProgramTemplate,
  QuickWeightEntry,
  SavedProgram,
  UserProfile,
  WatWeightState,
  WorkoutDay,
  WorkoutSessionLog,
} from "@/types/workout";
import { getSupabaseBrowserClient } from "@/utils/supabase/client";

function playTimerBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore restricted audio context errors
  }
}

type MainTab = "workout" | "programs" | "history";

function syncActiveProgramIntoSaved(
  prev: WatWeightState,
  nextDays: WorkoutDay[],
  nextActiveDayId: string
): SavedProgram[] {
  const nowIso = new Date().toISOString();
  const exists = prev.savedPrograms.some((p) => p.id === prev.programId);
  const updatedEntry: SavedProgram = {
    id: prev.programId,
    name: prev.programName,
    subtitle: prev.programSubtitle,
    activeDayId: nextActiveDayId,
    days: nextDays,
    updatedAt: nowIso,
  };
  if (!exists) {
    return [updatedEntry, ...prev.savedPrograms];
  }
  return prev.savedPrograms.map((p) =>
    p.id === prev.programId ? updatedEntry : p
  );
}

export function WatWeightApp() {
  const [state, setState] = useState<WatWeightState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>("workout");

  // Auth & Relational Cloud Sync
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const authUserRef = useRef<SupabaseUser | null>(null);
  authUserRef.current = authUser;
  const programSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const lastCloudRefreshRef = useRef(0);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals
  const [exModalOpen, setExModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<DayExercise | null>(
    null
  );
  const [swapTargetExercise, setSwapTargetExercise] =
    useState<DayExercise | null>(null);

  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [dayModalMode, setDayModalMode] = useState<"create" | "edit">(
    "create"
  );
  const [accountOpen, setAccountOpen] = useState(false);

  // Rest timer (wall-clock safe on iOS background)
  const [timerBarVisible, setTimerBarVisible] = useState(false);
  const [timerDuration, setTimerDuration] = useState(90);
  const [timerRemaining, setTimerRemaining] = useState(90);
  const [timerActive, setTimerActive] = useState(false);
  const timerEndAtRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2300);
  }, []);

  // Hydrate from localStorage once on mount
  useEffect(() => {
    const loaded = loadLocalState();
    setState(loaded);
    setHydrated(true);
  }, []);

  // Persist every state change to localStorage
  useEffect(() => {
    if (!hydrated) return;
    saveLocalState(state);
  }, [state, hydrated]);

  // Pull full account data from Supabase relational tables
  const syncFromAccount = useCallback(
    async (user: SupabaseUser, silent = false) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      setCloudSyncing(true);
      try {
        const merged = await pullFullAccountFromCloud(
          supabase,
          user.id,
          stateRef.current
        );
        const googleName = String(
          user.user_metadata?.full_name || user.user_metadata?.name || ""
        ).trim();
        if (!merged.profile.displayName && googleName) {
          merged.profile = { ...merged.profile, displayName: googleName };
          upsertProfileCloud(supabase, user.id, merged.profile, merged.programId).catch(
            () => {}
          );
        }
        setState(merged);
        if (!silent) {
          showToast("ซิงก์ข้อมูลบัญชีล่าสุดเรียบร้อย");
        }
      } catch {
        if (!silent) {
          showToast("ซิงก์ข้อมูลคลาวด์ไม่สำเร็จ (ข้อมูลในเครื่องยังปลอดภัย)");
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    [showToast]
  );

  // Initialize Supabase Auth session + listener
  useEffect(() => {
    if (!hydrated) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setAuthUser(data.user);
        syncFromAccount(data.user, true);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setAuthUser(nextUser);
      if (event === "SIGNED_IN" && nextUser) {
        syncFromAccount(nextUser, true);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [hydrated, syncFromAccount]);

  // Refresh from cloud when returning to app/tab (iOS Home Screen PWA & bfcache safe)
  useEffect(() => {
    if (!hydrated || !authUser) return;
    const onResume = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastCloudRefreshRef.current < 3_000) return;
      lastCloudRefreshRef.current = now;
      syncFromAccount(authUser, true);
    };
    const onPageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) {
        syncFromAccount(authUser, true);
      }
    };
    window.addEventListener("focus", onResume);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onResume);
    return () => {
      window.removeEventListener("focus", onResume);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onResume);
    };
  }, [hydrated, authUser, syncFromAccount]);

  // Helper to run background relational cloud write safely
  const runCloudTask = useCallback(
    async (task: (userId: string) => Promise<void>) => {
      const user = authUserRef.current;
      const supabase = getSupabaseBrowserClient();
      if (!user || !supabase) return;
      setCloudSyncing(true);
      try {
        await task(user.id);
        setState((prev) => ({
          ...prev,
          syncMeta: {
            ...prev.syncMeta,
            lastSyncedAt: new Date().toISOString(),
          },
        }));
      } catch {
        // Keep local data intact on offline/network errors
      } finally {
        setCloudSyncing(false);
      }
    },
    []
  );

  // Debounced sync for active program edits (1.2s)
  const scheduleActiveProgramSync = useCallback(() => {
    if (programSyncTimerRef.current) clearTimeout(programSyncTimerRef.current);
    programSyncTimerRef.current = setTimeout(() => {
      const snap = stateRef.current;
      const activeProg =
        snap.savedPrograms.find((p) => p.id === snap.programId) || {
          id: snap.programId,
          name: snap.programName,
          subtitle: snap.programSubtitle,
          activeDayId: snap.activeDayId,
          days: snap.days,
          updatedAt: new Date().toISOString(),
        };
      runCloudTask(async (userId) => {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return;
        await upsertProgramCloud(supabase, userId, activeProg);
      });
    }, 1200);
  }, [runCloudTask]);

  // Wall-clock countdown tick
  useEffect(() => {
    if (!timerActive) return;
    const syncClock = () => {
      if (!timerEndAtRef.current) return;
      const secsLeft = Math.max(
        0,
        Math.ceil((timerEndAtRef.current - Date.now()) / 1000)
      );
      setTimerRemaining(secsLeft);
      if (secsLeft <= 0) {
        timerEndAtRef.current = null;
        setTimerActive(false);
        playTimerBeep();
        showToast("ครบเวลาพักแล้ว!");
      }
    };

    syncClock();
    const id = setInterval(syncClock, 500);
    window.addEventListener("focus", syncClock);
    document.addEventListener("visibilitychange", syncClock);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", syncClock);
      document.removeEventListener("visibilitychange", syncClock);
    };
  }, [timerActive, showToast]);

  const updateProgramDays = useCallback(
    (
      daysUpdater: (days: WorkoutDay[]) => WorkoutDay[],
      nextActiveDayId?: string
    ) => {
      setState((prev) => {
        const nextDays = daysUpdater(prev.days);
        const resolvedActiveId =
          nextActiveDayId !== undefined
            ? nextActiveDayId
            : nextDays.some((d) => d.id === prev.activeDayId)
              ? prev.activeDayId
              : nextDays[0]?.id || "";
        return {
          ...prev,
          days: nextDays,
          activeDayId: resolvedActiveId,
          savedPrograms: syncActiveProgramIntoSaved(
            prev,
            nextDays,
            resolvedActiveId
          ),
          syncMeta: {
            ...prev.syncMeta,
            lastModifiedAt: new Date().toISOString(),
          },
        };
      });
      scheduleActiveProgramSync();
    },
    [scheduleActiveProgramSync]
  );

  const activeDay = useMemo(() => {
    return (
      state.days.find((d) => d.id === state.activeDayId) ||
      state.days[0] ||
      null
    );
  }, [state.days, state.activeDayId]);

  const activeDayStats = useMemo(() => {
    if (!activeDay) return { total: 0, done: 0 };
    return activeDay.exercises.reduce(
      (acc, ex) => {
        const cSets = Array.isArray(ex.completedSets) ? ex.completedSets : [];
        return {
          total: acc.total + cSets.length,
          done: acc.done + cSets.filter(Boolean).length,
        };
      },
      { total: 0, done: 0 }
    );
  }, [activeDay]);

  const startTimerWithDuration = useCallback((sec: number) => {
    timerEndAtRef.current = Date.now() + sec * 1000;
    setTimerBarVisible(true);
    setTimerDuration(sec);
    setTimerRemaining(sec);
    setTimerActive(true);
  }, []);

  // Activate a SavedProgram / Template / Custom / AI Program
  const activateProgram = useCallback(
    (program: SavedProgram, editMode = false) => {
      setState((prev) => {
        const exists = prev.savedPrograms.some((p) => p.id === program.id);
        const nextSaved = exists
          ? prev.savedPrograms.map((p) => (p.id === program.id ? program : p))
          : [program, ...prev.savedPrograms];
        return {
          ...prev,
          programId: program.id,
          programName: program.name,
          programSubtitle: program.subtitle,
          days: program.days,
          activeDayId: program.activeDayId || program.days[0]?.id || "",
          savedPrograms: nextSaved,
          editRoutineMode: editMode,
          showProgramSetup: false,
          syncMeta: {
            ...prev.syncMeta,
            lastModifiedAt: new Date().toISOString(),
          },
        };
      });

      runCloudTask(async (userId) => {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return;
        await Promise.all([
          upsertProgramCloud(supabase, userId, program),
          upsertProfileCloud(
            supabase,
            userId,
            stateRef.current.profile,
            program.id
          ),
        ]);
      });
    },
    [runCloudTask]
  );

  const handleSelectSavedProgram = (prog: SavedProgram) => {
    activateProgram(prog, false);
    setActiveTab("workout");
    showToast(`สลับไปใช้ "${prog.name}" แล้ว`);
  };

  const handleDeleteSavedProgram = (programId: string) => {
    setState((prev) => {
      const remaining = prev.savedPrograms.filter((p) => p.id !== programId);
      if (remaining.length === 0) return prev;
      const isDeletingCurrent = prev.programId === programId;
      const nextCurrent = isDeletingCurrent
        ? remaining[0]
        : remaining.find((p) => p.id === prev.programId) || remaining[0];
      return {
        ...prev,
        programId: nextCurrent.id,
        programName: nextCurrent.name,
        programSubtitle: nextCurrent.subtitle,
        days: nextCurrent.days,
        activeDayId: nextCurrent.activeDayId,
        savedPrograms: remaining,
      };
    });

    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await deleteProgramCloud(supabase, userId, programId);
    });
    showToast("ลบโปรแกรมออกจากรายการแล้ว");
  };

  const handleSelectTemplate = (template: ProgramTemplate) => {
    const existing = state.savedPrograms.find((p) => p.id === template.id);
    if (
      existing &&
      !window.confirm(
        `คุณมี "${template.name}" อยู่ในโปรแกรมของฉันแล้ว ต้องการรีเซ็ตเป็นค่าเริ่มต้นของเทมเพลตนี้ไหม?`
      )
    ) {
      handleSelectSavedProgram(existing);
      return;
    }

    const nextDays = cloneProgramDays(template.days);
    const prog: SavedProgram = {
      id: template.id,
      name: template.name,
      subtitle: template.subtitle,
      activeDayId: nextDays[0]?.id || "",
      days: nextDays,
      updatedAt: new Date().toISOString(),
    };
    activateProgram(prog, false);
    setActiveTab("workout");
    showToast(`โหลดโปรแกรม "${template.name}" แล้ว`);
  };

  const handleCreateCustomProgram = ({
    name,
    subtitle,
    dayCount,
  }: {
    name: string;
    subtitle: string;
    dayCount: number;
  }) => {
    const blankDays: WorkoutDay[] = Array.from(
      { length: Math.max(1, Math.min(7, dayCount)) },
      (_, i) => ({
        id: `custom-day-${i + 1}-${Date.now()}`,
        code: `DAY ${i + 1}`,
        tabLabel: `Day ${i + 1}`,
        title: `Day ${i + 1}`,
        focus: "กด + เพิ่มท่าในวันนี้ เพื่อจัดตารางของตัวเอง",
        exercises: [],
      })
    );

    const prog: SavedProgram = {
      id: `custom_${Date.now()}`,
      name,
      subtitle,
      activeDayId: blankDays[0].id,
      days: blankDays,
      updatedAt: new Date().toISOString(),
    };
    activateProgram(prog, true);
    setActiveTab("workout");
    showToast(`สร้างโปรแกรม "${name}" (${dayCount} วัน) แล้ว`);
  };

  const handleImportJsonText = (rawText: string) => {
    try {
      const result = parseImportedJson(rawText);
      if (result.mode === "full_state" && result.statePatch) {
        const patch = result.statePatch;
        setState(patch);
        setAccountOpen(false);
        setActiveTab("workout");
        runCloudTask(async (userId) => {
          const supabase = getSupabaseBrowserClient();
          if (!supabase) return;
          const activeProg =
            patch.savedPrograms.find((p) => p.id === patch.programId) ||
            patch.savedPrograms[0];
          if (activeProg) await upsertProgramCloud(supabase, userId, activeProg);
        });
        showToast("นำเข้าข้อมูลสำรอง JSON เรียบร้อย");
      } else if (result.mode === "program_only" && result.days) {
        const prog: SavedProgram = {
          id: `ai_import_${Date.now()}`,
          name: result.programName || "AI Program",
          subtitle: result.programSubtitle || "โปรแกรมที่นำเข้าจาก JSON",
          activeDayId: result.days[0]?.id || "",
          days: result.days,
          updatedAt: new Date().toISOString(),
        };
        activateProgram(prog, false);
        setAccountOpen(false);
        setActiveTab("workout");
        showToast(`นำเข้าโปรแกรม "${prog.name}" แล้ว`);
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "อ่าน JSON ไม่ได้ กรุณาตรวจสอบรูปแบบอีกครั้ง"
      );
    }
  };

  // Exercise actions
  const handleToggleSet = (exId: string, setIdx: number) => {
    if (!activeDay) return;
    let shouldStartRest = false;

    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.map((ex) => {
            if (ex.id !== exId) return ex;
            const nextSets = [...ex.completedSets];
            nextSets[setIdx] = !nextSets[setIdx];
            if (nextSets[setIdx]) shouldStartRest = true;
            return { ...ex, completedSets: nextSets };
          }),
        };
      })
    );

    if (shouldStartRest) {
      startTimerWithDuration(timerDuration);
    }
  };

  const handleUpdateNumeric = (
    exId: string,
    field: "weightVal" | "repsVal",
    val: string
  ) => {
    if (!activeDay) return;
    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.map((ex) => {
            if (ex.id !== exId) return ex;
            const updated = { ...ex, [field]: val };
            const wTrim = updated.weightVal.trim();
            const rTrim = updated.repsVal.trim();
            const wPart = wTrim ? (wTrim === "0" ? "BW" : `${wTrim} kg`) : "";
            const rPart = rTrim ? `${rTrim} ครั้ง` : "";
            const combined = [wPart, rPart].filter(Boolean).join(" x ");
            return {
              ...updated,
              lastStat: combined || updated.lastStat,
            };
          }),
        };
      })
    );
  };

  const handleFillPreviousValues = (
    exId: string,
    weight: number,
    reps: number
  ) => {
    if (!activeDay) return;
    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.map((ex) =>
            ex.id === exId
              ? {
                  ...ex,
                  weightVal: String(weight),
                  repsVal: reps > 0 ? String(reps) : ex.repsVal,
                }
              : ex
          ),
        };
      })
    );
    showToast("กรอกค่าจากครั้งล่าสุดให้แล้ว");
  };

  const handleMoveExercise = (exId: string, delta: -1 | 1) => {
    if (!activeDay) return;
    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;
        const idx = d.exercises.findIndex((e) => e.id === exId);
        const target = idx + delta;
        if (idx === -1 || target < 0 || target >= d.exercises.length) {
          return d;
        }
        const nextList = [...d.exercises];
        const [moved] = nextList.splice(idx, 1);
        nextList.splice(target, 0, moved);
        return { ...d, exercises: nextList };
      })
    );
  };

  const handleDeleteExercise = (exId: string) => {
    if (!activeDay) return;
    updateProgramDays((days) =>
      days.map((d) =>
        d.id !== activeDay.id
          ? d
          : { ...d, exercises: d.exercises.filter((e) => e.id !== exId) }
      )
    );
    showToast("ลบท่าออกจากวันนี้แล้ว");
  };

  const handlePickCatalogExercise = (
    catalogEx: CatalogExercise,
    setsCount: number,
    repsText: string
  ) => {
    if (!activeDay) return;
    const count = Math.max(1, Math.min(8, setsCount || 3));
    const target = repsText.includes("x") ? repsText : `${repsText} x ${count}`;
    const nextFields: DayExercise = {
      id: `${catalogEx.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      catalogId: catalogEx.id,
      name: catalogEx.name,
      category: catalogEx.category,
      target,
      setsCount: count,
      lastStat: "",
      weightVal:
        catalogEx.category === "HOME" || catalogEx.category === "CORE"
          ? "0"
          : "",
      repsVal: "",
      note: catalogEx.tip || "",
      completedSets: Array(count).fill(false),
    };

    const isSwapping = Boolean(swapTargetExercise);

    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;
        if (swapTargetExercise) {
          return {
            ...d,
            exercises: d.exercises.map((e) =>
              e.id === swapTargetExercise.id
                ? { ...nextFields, id: swapTargetExercise.id }
                : e
            ),
          };
        }
        return {
          ...d,
          exercises: [...d.exercises, nextFields],
        };
      })
    );

    setExModalOpen(false);
    setSwapTargetExercise(null);
    showToast(
      isSwapping
        ? `สลับเป็น "${catalogEx.name}" แล้ว`
        : `เพิ่ม "${catalogEx.name}" แล้ว`
    );
  };

  const handleSaveCustomExercise = (payload: {
    editId?: string;
    name: string;
    category: ExerciseCategory;
    setsCount: number;
    target: string;
    lastStat: string;
    note: string;
  }) => {
    if (!activeDay) return;
    const count = Math.max(1, Math.min(8, payload.setsCount || 3));

    updateProgramDays((days) =>
      days.map((d) => {
        if (d.id !== activeDay.id) return d;

        if (payload.editId) {
          return {
            ...d,
            exercises: d.exercises.map((ex) => {
              if (ex.id !== payload.editId) return ex;
              return {
                ...ex,
                name: payload.name,
                category: payload.category,
                setsCount: count,
                target: payload.target,
                lastStat: payload.lastStat,
                note: payload.note,
                completedSets: Array.from({ length: count }, (_, idx) =>
                  Boolean(ex.completedSets[idx])
                ),
              };
            }),
          };
        }

        if (swapTargetExercise) {
          return {
            ...d,
            exercises: d.exercises.map((ex) => {
              if (ex.id !== swapTargetExercise.id) return ex;
              return {
                ...ex,
                catalogId: undefined,
                name: payload.name,
                category: payload.category,
                setsCount: count,
                target: payload.target,
                lastStat: payload.lastStat,
                weightVal:
                  payload.category === "HOME" || payload.category === "CORE"
                    ? "0"
                    : "",
                repsVal: "",
                note: payload.note,
                completedSets: Array(count).fill(false),
              };
            }),
          };
        }

        return {
          ...d,
          exercises: [
            ...d.exercises,
            {
              id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              name: payload.name,
              category: payload.category,
              target: payload.target,
              setsCount: count,
              lastStat: payload.lastStat,
              weightVal:
                payload.category === "HOME" || payload.category === "CORE"
                  ? "0"
                  : "",
              repsVal: "",
              note: payload.note,
              completedSets: Array(count).fill(false),
            },
          ],
        };
      })
    );

    setExModalOpen(false);
    setEditingExercise(null);
    setSwapTargetExercise(null);
    showToast(payload.editId ? "อัปเดตท่าแล้ว" : `บันทึก "${payload.name}" แล้ว`);
  };

  // Day builder actions
  const handleSaveDay = (payload: {
    mode: "create" | "edit";
    tabLabel: string;
    title: string;
    focus: string;
  }) => {
    if (payload.mode === "edit" && activeDay) {
      updateProgramDays((days) =>
        days.map((d) =>
          d.id === activeDay.id
            ? {
                ...d,
                tabLabel: payload.tabLabel,
                title: payload.title,
                focus: payload.focus || "ตารางที่ออกแบบเอง",
              }
            : d
        )
      );
      showToast("อัปเดตวันซ้อมแล้ว");
    } else {
      const newIdx = state.days.length + 1;
      const newDay: WorkoutDay = {
        id: `day-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: `DAY ${newIdx}`,
        tabLabel: payload.tabLabel,
        title: payload.title,
        focus: payload.focus || "กด + เพิ่มท่าในวันนี้ เพื่อเริ่มจัดตาราง",
        exercises: [],
      };
      updateProgramDays((days) => [...days, newDay], newDay.id);
      showToast(`สร้าง "${payload.tabLabel}" แล้ว`);
    }
    setDayModalOpen(false);
  };

  const handleDeleteActiveDay = () => {
    if (!activeDay) return;
    if (state.days.length <= 1) {
      showToast("ต้องมีอย่างน้อย 1 วันในโปรแกรม");
      return;
    }
    if (
      activeDay.exercises.length > 0 &&
      !window.confirm(
        `ลบ "${activeDay.tabLabel}" และท่าทั้งหมดในวันนี้ใช่ไหม?`
      )
    ) {
      return;
    }

    const idx = state.days.findIndex((d) => d.id === activeDay.id);
    const remaining = state.days
      .filter((d) => d.id !== activeDay.id)
      .map((d, i) => ({ ...d, code: `DAY ${i + 1}` }));
    const fallback = remaining[Math.max(0, idx - 1)] || remaining[0];

    updateProgramDays(() => remaining, fallback.id);
    showToast("ลบวันออกแล้ว");
  };

  // Finish session -> save log row directly to workout_logs
  const handleFinishSession = () => {
    if (!activeDay) return;
    const items: WorkoutSessionLog["items"] = [];
    let vol = 0;
    const prs: string[] = [];

    activeDay.exercises.forEach((ex) => {
      const total = ex.completedSets.length;
      const done = ex.completedSets.filter(Boolean).length;
      const w = parseNum(ex.weightVal);
      const r = parseNum(ex.repsVal);
      if (!done && !w && !r) return;

      const best = calcE1rm(w, r);
      let prevBest = 0;
      state.history.forEach((h) => {
        h.items.forEach((it) => {
          if (it.name === ex.name) {
            prevBest = Math.max(prevBest, calcE1rm(it.weight, it.reps));
          }
        });
      });
      if (best > 0 && prevBest > 0 && best > prevBest) {
        prs.push(ex.name);
      }

      vol += w * r * done;
      items.push({
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: ex.name,
        category: ex.category,
        weight: w,
        reps: r,
        sets: done,
        setsTotal: total,
      });
    });

    if (items.length === 0) {
      showToast("ยังไม่มีข้อมูลให้บันทึก — กรอกน้ำหนัก/ครั้ง หรือติ๊กเซ็ตก่อน");
      return;
    }

    const newLog: WorkoutSessionLog = {
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: new Date().toISOString(),
      day: activeDay.title,
      program: state.programName,
      volume: Math.round(vol),
      items,
    };

    setState((prev) => {
      const nextDays = prev.days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.map((ex) => ({
            ...ex,
            completedSets: Array(ex.completedSets.length || ex.setsCount).fill(
              false
            ),
            weightVal:
              ex.category === "HOME" || ex.category === "CORE" ? "0" : "",
            repsVal: "",
          })),
        };
      });

      return {
        ...prev,
        history: [...prev.history, newLog].slice(-400),
        days: nextDays,
        savedPrograms: syncActiveProgramIntoSaved(
          prev,
          nextDays,
          prev.activeDayId
        ),
      };
    });

    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await upsertWorkoutLogCloud(supabase, userId, newLog);
    });
    scheduleActiveProgramSync();

    timerEndAtRef.current = null;
    setTimerActive(false);
    setTimerBarVisible(false);
    showToast(
      prs.length > 0
        ? `PR ใหม่: ${prs[0]}${prs.length > 1 ? ` +${prs.length - 1}` : ""}`
        : `บันทึกเซสชันแล้ว · Volume ${Math.round(vol)} kg`
    );
  };

  // History edit / delete
  const handleUpdateHistorySession = (updated: WorkoutSessionLog) => {
    setState((prev) => ({
      ...prev,
      history: prev.history.map((h) => (h.id === updated.id ? updated : h)),
    }));
    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await upsertWorkoutLogCloud(supabase, userId, updated);
    });
    showToast("แก้ไขประวัติเรียบร้อย");
  };

  const handleDeleteHistorySession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      history: prev.history.filter((h) => h.id !== sessionId),
    }));
    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await deleteWorkoutLogCloud(supabase, userId, sessionId);
    });
    showToast("ลบรายการประวัติแล้ว");
  };

  // Bodyweight log
  const handleAddWeight = (weight: number, note: string) => {
    const entry: QuickWeightEntry = {
      id: `bw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      weight,
      note,
      date: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      quickWeights: [entry, ...prev.quickWeights].slice(0, 120),
    }));
    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await upsertBodyWeightCloud(supabase, userId, entry);
    });
    showToast(`บันทึกน้ำหนัก ${weight.toFixed(1)} kg แล้ว`);
  };

  const handleRemoveWeight = (id: string) => {
    setState((prev) => ({
      ...prev,
      quickWeights: prev.quickWeights.filter((w) => w.id !== id),
    }));
    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await deleteBodyWeightCloud(supabase, userId, id);
    });
  };

  // Profile update
  const handleUpdateProfile = (profile: UserProfile) => {
    setState((prev) => ({ ...prev, profile }));
    runCloudTask(async (userId) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      await upsertProfileCloud(
        supabase,
        userId,
        profile,
        stateRef.current.programId
      );
    });
  };

  const handleResetCurrentProgram = () => {
    const tpl = getProgramTemplateById(state.programId);
    if (tpl) {
      const resetDays = cloneProgramDays(tpl.days);
      updateProgramDays(() => resetDays, resetDays[0]?.id || "");
      showToast(`คืนค่าตาราง "${tpl.name}" แล้ว`);
    } else {
      updateProgramDays((days) =>
        days.map((d) => ({
          ...d,
          exercises: d.exercises.map((ex) => ({
            ...ex,
            weightVal:
              ex.category === "HOME" || ex.category === "CORE" ? "0" : "",
            repsVal: "",
            completedSets: Array(ex.completedSets.length || ex.setsCount).fill(
              false
            ),
          })),
        }))
      );
      showToast("ล้างค่าที่กรอกค้างไว้เรียบร้อย");
    }
  };

  const handleHardRefresh = async () => {
    if (programSyncTimerRef.current) {
      clearTimeout(programSyncTimerRef.current);
      programSyncTimerRef.current = null;
      const user = authUserRef.current;
      const supabase = getSupabaseBrowserClient();
      if (user && supabase) {
        const snap = stateRef.current;
        const activeProg =
          snap.savedPrograms.find((p) => p.id === snap.programId) || {
            id: snap.programId,
            name: snap.programName,
            subtitle: snap.programSubtitle,
            activeDayId: snap.activeDayId,
            days: snap.days,
            updatedAt: new Date().toISOString(),
          };
        try {
          await upsertProgramCloud(supabase, user.id, activeProg);
        } catch {
          // Safe fallback: local state is already saved in localStorage
        }
      }
    }
    window.location.reload();
  };

  const accountLabel = authUser
    ? state.profile.displayName || authUser.email?.split("@")[0] || "บัญชีของฉัน"
    : "เข้าสู่ระบบ";

  return (
    <div className="min-h-screen bg-paper-bg text-ink-primary">
      {/* Slim Single-Row Sticky Header */}
      <header className="safe-header sticky top-0 z-30 border-b border-paper-line bg-paper-bg/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 pb-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-primary text-paper-card">
              <Dumbbell className="h-4 w-4 text-court" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-ink-primary">
                Wat-Weight
              </h1>
              <p className="truncate text-[11px] font-semibold text-ink-secondary">
                {state.programName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleHardRefresh}
              className="tap-btn inline-flex w-10 items-center justify-center rounded-xl border border-paper-lineStrong bg-paper-card text-ink-secondary hover:border-court hover:text-court"
              aria-label="รีเฟรชหน้าเว็บและซิงก์ข้อมูลล่าสุด"
              title="รีเฟรชหน้าจอ"
            >
              <RefreshCw
                className={`h-4 w-4 ${cloudSyncing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => setTimerBarVisible((v) => !v)}
              className={`tap-btn inline-flex items-center gap-1 rounded-xl border px-2.5 text-xs font-bold ${
                timerActive
                  ? "border-court bg-court-soft text-court"
                  : "border-paper-lineStrong bg-paper-card text-ink-primary hover:border-court"
              }`}
              aria-label="เปิด/ปิดตัวจับเวลาพัก"
            >
              <Timer className="h-4 w-4 text-court" aria-hidden="true" />
              <span className="tabular-nums">
                {timerActive ? formatSecondsClock(timerRemaining) : "พัก"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className={`tap-btn inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                authUser
                  ? "border-emerald-700/35 bg-emerald-50 text-emerald-800"
                  : "border-court/40 bg-court-soft/60 text-court hover:border-court"
              }`}
              aria-label="บัญชีผู้ใช้และตั้งค่า"
            >
              {authUser ? (
                <UserCheck
                  className={`h-4 w-4 shrink-0 ${
                    cloudSyncing ? "animate-pulse" : ""
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="max-w-[96px] truncate">
                {cloudSyncing ? "ซิงก์..." : accountLabel}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content by Bottom Tab */}
      {activeTab === "programs" ? (
        <ProgramSetupView
          currentProgramId={state.programId}
          savedPrograms={state.savedPrograms}
          onSelectSavedProgram={handleSelectSavedProgram}
          onDeleteSavedProgram={handleDeleteSavedProgram}
          onSelectTemplate={handleSelectTemplate}
          onCreateCustomProgram={handleCreateCustomProgram}
          onImportJsonText={handleImportJsonText}
          onToast={showToast}
        />
      ) : activeTab === "history" ? (
        <HistoryAndStatsView
          history={state.history}
          quickWeights={state.quickWeights}
          targetWeightKg={state.profile.targetWeightKg}
          onAddWeight={handleAddWeight}
          onRemoveWeight={handleRemoveWeight}
          onUpdateSession={handleUpdateHistorySession}
          onDeleteSession={handleDeleteHistorySession}
          onToast={showToast}
        />
      ) : (
        /* TAB: WORKOUT */
        <main
          className={`mx-auto max-w-2xl space-y-3.5 pt-3.5 ${
            timerBarVisible ? "safe-main-with-timer" : "safe-main"
          }`}
        >
          {/* Day Tabs Strip */}
          <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 no-scrollbar">
            {state.days.map((day) => {
              const active = activeDay?.id === day.id;
              const total = day.exercises.reduce(
                (a, e) => a + e.completedSets.length,
                0
              );
              const done = day.exercises.reduce(
                (a, e) => a + e.completedSets.filter(Boolean).length,
                0
              );

              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => updateProgramDays((days) => days, day.id)}
                  className={`tap-btn inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-left ${
                    active
                      ? "border-court bg-court text-white font-extrabold shadow-xs"
                      : "border-paper-lineStrong bg-paper-card text-ink-primary font-bold hover:border-ink-primary"
                  }`}
                >
                  <span className="text-xs sm:text-sm">{day.tabLabel}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-paper-subtle text-ink-secondary"
                    }`}
                  >
                    {done}/{total}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setDayModalMode("create");
                setDayModalOpen(true);
              }}
              className="tap-btn shrink-0 rounded-xl border border-dashed border-paper-lineStrong bg-paper-card px-3 text-xs font-extrabold text-court hover:border-court"
            >
              + วัน
            </button>
          </div>

          {/* Compact Active Day Card */}
          {activeDay && (
            <section className="rounded-2xl border border-paper-line bg-paper-card p-3.5 shadow-[0_1px_2px_rgba(22,22,21,0.04)]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-court-soft px-2 py-0.5 text-[11px] font-extrabold text-court">
                      {activeDay.code}
                    </span>
                    <span className="text-xs font-bold text-ink-secondary tabular-nums">
                      เช็กแล้ว {activeDayStats.done}/{activeDayStats.total} เซ็ต
                    </span>
                  </div>
                  <h2 className="mt-1 truncate text-base font-extrabold tracking-tight text-ink-primary sm:text-lg">
                    {activeDay.title}
                  </h2>
                  {activeDay.focus && (
                    <p className="truncate text-xs text-ink-secondary">
                      {activeDay.focus}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleFinishSession}
                    className="tap-btn inline-flex items-center gap-1 rounded-xl bg-ink-primary px-3 text-xs font-extrabold text-paper-card hover:bg-court"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>จบเซสชัน</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        editRoutineMode: !prev.editRoutineMode,
                      }))
                    }
                    className={`tap-btn inline-flex w-11 items-center justify-center rounded-xl border ${
                      state.editRoutineMode
                        ? "border-ink-primary bg-ink-primary text-paper-card"
                        : "border-paper-lineStrong bg-paper-bg text-ink-primary hover:border-court"
                    }`}
                    aria-label="แก้ไขตารางและวัน"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {state.editRoutineMode && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-paper-line pt-3">
                  <span className="text-xs font-bold text-ink-secondary">
                    โหมดจัดตาราง:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDayModalMode("edit");
                        setDayModalOpen(true);
                      }}
                      className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court"
                    >
                      แก้ชื่อวัน
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDayModalMode("create");
                        setDayModalOpen(true);
                      }}
                      className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court"
                    >
                      + วันใหม่
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteActiveDay}
                      className="tap-btn rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      ลบวันนี้
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Exercise Cards */}
          <section className="space-y-2.5">
            {!activeDay || activeDay.exercises.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-paper-lineStrong bg-paper-card p-6 text-center">
                <p className="text-sm font-extrabold text-ink-primary">
                  ยังไม่มีท่าใน {activeDay?.title || "วันนี้"}
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  เพิ่มท่าจากคลังท่า (Gym / Home / Core) ได้ทันที
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingExercise(null);
                    setSwapTargetExercise(null);
                    setExModalOpen(true);
                  }}
                  className="tap-btn mt-4 inline-flex items-center gap-1.5 rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>เพิ่มท่าในวันนี้</span>
                </button>
              </div>
            ) : (
              activeDay.exercises.map((ex, idx) => {
                const isDoneAll =
                  ex.completedSets.length > 0 &&
                  ex.completedSets.every(Boolean);
                const prevLog = getLastLoggedStat(state.history, ex.name);
                const latestDisplay = prevLog ? prevLog.text : ex.lastStat;
                const weightPlaceholder =
                  prevLog && prevLog.weight > 0
                    ? `ล่าสุด ${prevLog.weight} kg`
                    : "น้ำหนัก (kg)";
                const repsPlaceholder =
                  prevLog && prevLog.reps > 0
                    ? `ล่าสุด ${prevLog.reps} ครั้ง`
                    : "จำนวนครั้ง";

                return (
                  <article
                    key={ex.id}
                    className={`rounded-2xl border p-3.5 shadow-[0_1px_2px_rgba(22,22,21,0.04)] ${
                      isDoneAll
                        ? "border-emerald-700/35 bg-white"
                        : "border-paper-line bg-paper-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                            isDoneAll
                              ? "bg-emerald-700 text-white"
                              : "bg-paper-subtle text-ink-primary"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CategoryBadge category={ex.category} />
                            <span className="rounded-md bg-court-soft px-2 py-0.5 text-[11px] font-extrabold text-court tabular-nums">
                              {ex.target}
                            </span>
                          </div>
                          <h3 className="mt-1 break-words text-sm font-extrabold leading-snug text-ink-primary sm:text-base">
                            {ex.name}
                          </h3>
                          {ex.note && (
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {ex.note}
                            </p>
                          )}
                          {(latestDisplay || prevLog) && (
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              {latestDisplay && (
                                <span className="text-xs font-medium text-ink-secondary tabular-nums">
                                  ล่าสุด: {latestDisplay}
                                </span>
                              )}
                              {prevLog &&
                                (prevLog.weight > 0 || prevLog.reps > 0) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleFillPreviousValues(
                                        ex.id,
                                        prevLog.weight,
                                        prevLog.reps
                                      )
                                    }
                                    className="rounded-md border border-paper-lineStrong bg-paper-bg px-2 py-0.5 text-[11px] font-extrabold text-court hover:border-court"
                                  >
                                    ใช้ค่าเดิม
                                  </button>
                                )}
                            </div>
                          )}
                        </div>
                      </div>

                      {state.editRoutineMode ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveExercise(ex.id, -1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-paper-line bg-paper-bg text-ink-secondary hover:border-ink-primary disabled:pointer-events-none disabled:opacity-25"
                            aria-label="เลื่อนขึ้น"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDay.exercises.length - 1}
                            onClick={() => handleMoveExercise(ex.id, 1)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-paper-line bg-paper-bg text-ink-secondary hover:border-ink-primary disabled:pointer-events-none disabled:opacity-25"
                            aria-label="เลื่อนลง"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSwapTargetExercise(null);
                              setEditingExercise(ex);
                              setExModalOpen(true);
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-paper-line bg-paper-bg text-ink-secondary hover:border-court hover:text-court"
                            aria-label="แก้ไขท่า"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExercise(ex.id)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-paper-line bg-paper-bg text-ink-secondary hover:border-red-400 hover:text-red-700"
                            aria-label="ลบท่า"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExercise(null);
                            setSwapTargetExercise(ex);
                            setExModalOpen(true);
                          }}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-paper-line bg-paper-bg px-2.5 text-[11px] font-extrabold text-court hover:border-court"
                        >
                          <ArrowLeftRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>สลับท่า</span>
                        </button>
                      )}
                    </div>

                    {/* Weight & Reps Inputs */}
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        value={ex.weightVal}
                        placeholder={weightPlaceholder}
                        aria-label={`น้ำหนัก ${ex.name} (kg)`}
                        onChange={(e) =>
                          handleUpdateNumeric(
                            ex.id,
                            "weightVal",
                            e.target.value
                          )
                        }
                        className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-bold text-ink-primary tabular-nums placeholder:font-normal placeholder:text-ink-muted focus:border-court focus:bg-white focus:outline-none"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        step="1"
                        value={ex.repsVal}
                        placeholder={repsPlaceholder}
                        aria-label={`จำนวนครั้ง ${ex.name}`}
                        onChange={(e) =>
                          handleUpdateNumeric(ex.id, "repsVal", e.target.value)
                        }
                        className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-bold text-ink-primary tabular-nums placeholder:font-normal placeholder:text-ink-muted focus:border-court focus:bg-white focus:outline-none"
                      />
                    </div>

                    {/* Set Check Buttons */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {ex.completedSets.map((checked, sIdx) => (
                        <button
                          key={`${ex.id}-set-${sIdx}`}
                          type="button"
                          onClick={() => handleToggleSet(ex.id, sIdx)}
                          className={`tap-btn min-w-[60px] flex-1 rounded-xl border text-xs font-extrabold tabular-nums sm:flex-initial sm:px-3.5 ${
                            checked
                              ? "border-emerald-700/30 bg-emerald-700 text-white"
                              : "border-paper-lineStrong bg-paper-bg text-ink-primary hover:border-court"
                          }`}
                        >
                          {checked ? "✓ " : ""}S{sIdx + 1}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })
            )}

            {/* Natural-flow Add Exercise Button */}
            {activeDay && activeDay.exercises.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingExercise(null);
                  setSwapTargetExercise(null);
                  setExModalOpen(true);
                }}
                className="tap-btn flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-paper-lineStrong bg-paper-card text-xs font-extrabold text-court hover:border-court"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>เพิ่มท่าใน {activeDay.tabLabel}</span>
              </button>
            )}
          </section>

          <AppFooter />
        </main>
      )}

      {/* Rest Timer Bar (floats above Bottom Nav when visible) */}
      {activeTab === "workout" && (
        <RestTimerBar
          visible={timerBarVisible}
          duration={timerDuration}
          remaining={timerRemaining}
          active={timerActive}
          onSelectDuration={(sec) => {
            timerEndAtRef.current = null;
            setTimerActive(false);
            setTimerDuration(sec);
            setTimerRemaining(sec);
          }}
          onToggleCountdown={() => {
            if (timerActive) {
              timerEndAtRef.current = null;
              setTimerActive(false);
            } else {
              const nextRem =
                timerRemaining <= 0 ? timerDuration : timerRemaining;
              timerEndAtRef.current = Date.now() + nextRem * 1000;
              setTimerRemaining(nextRem);
              setTimerActive(true);
            }
          }}
          onReset={() => {
            timerEndAtRef.current = null;
            setTimerActive(false);
            setTimerRemaining(timerDuration);
          }}
          onHide={() => setTimerBarVisible(false)}
        />
      )}

      {/* iPhone-Native Bottom Tab Navigation */}
      <nav
        className="safe-dock fixed inset-x-0 bottom-0 z-30 border-t border-paper-line bg-paper-card/95 pt-1.5 backdrop-blur-md"
        aria-label="เมนูหลัก"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("workout")}
            className={`tap-btn flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 ${
              activeTab === "workout"
                ? "text-court"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Dumbbell className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-extrabold">ซ้อมวันนี้</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("programs")}
            className={`tap-btn flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 ${
              activeTab === "programs"
                ? "text-court"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <Layers className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-extrabold">โปรแกรม</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`tap-btn flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 ${
              activeTab === "history"
                ? "text-court"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            <History className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-extrabold">
              ประวัติ ({state.history.length})
            </span>
          </button>
        </div>
      </nav>

      {/* Toast Notification */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 transition-all duration-200 ${
          toastMsg ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
        aria-live="polite"
      >
        {toastMsg && (
          <div className="rounded-xl border border-ink-primary bg-ink-primary px-4 py-2 text-xs font-bold text-paper-card shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>

      {/* Modals */}
      <ExerciseModal
        open={exModalOpen}
        dayTitle={activeDay?.tabLabel || ""}
        editingExercise={editingExercise}
        swapTargetExercise={swapTargetExercise}
        onClose={() => {
          setExModalOpen(false);
          setEditingExercise(null);
          setSwapTargetExercise(null);
        }}
        onPickCatalog={handlePickCatalogExercise}
        onSaveCustom={handleSaveCustomExercise}
      />

      <DayBuilderModal
        open={dayModalOpen}
        mode={dayModalMode}
        currentDay={activeDay}
        nextDayNumber={state.days.length + 1}
        onClose={() => setDayModalOpen(false)}
        onSave={handleSaveDay}
      />

      <AccountModal
        open={accountOpen}
        user={authUser}
        state={state}
        syncing={cloudSyncing}
        onClose={() => setAccountOpen(false)}
        onAuthSuccess={async () => {
          const supabase = getSupabaseBrowserClient();
          if (!supabase) return;
          const { data } = await supabase.auth.getUser();
          if (data.user) {
            setAuthUser(data.user);
            await syncFromAccount(data.user, false);
          }
        }}
        onForceSyncNow={async () => {
          if (authUser) await syncFromAccount(authUser, false);
        }}
        onSignedOut={() => {
          setAuthUser(null);
        }}
        onUpdateProfile={handleUpdateProfile}
        onImportJsonText={handleImportJsonText}
        onResetCurrentProgram={handleResetCurrentProgram}
        onToast={showToast}
      />
    </div>
  );
}
