"use client";

import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Cloud,
  Dumbbell,
  History,
  Layers,
  Pencil,
  Plus,
  Timer,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppFooter } from "@/components/AppFooter";
import { CategoryBadge } from "@/components/CategoryBadge";
import { DayBuilderModal } from "@/components/DayBuilderModal";
import { ExerciseModal } from "@/components/ExerciseModal";
import { HistoryAndStatsView } from "@/components/HistoryAndStatsView";
import { ProgramSetupView } from "@/components/ProgramSetupView";
import { RestTimerBar } from "@/components/RestTimerBar";
import { SyncAndUtilityModal } from "@/components/SyncAndUtilityModal";
import { cloneProgramDays, getProgramTemplateById } from "@/data/programs";
import {
  createDefaultState,
  loadLocalState,
  parseImportedJson,
  sanitizeFullState,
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
  UserProfile,
  WatWeightState,
  WorkoutDay,
  WorkoutSessionLog,
} from "@/types/workout";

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

export function WatWeightApp() {
  const [state, setState] = useState<WatWeightState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>("workout");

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
  const [utilityOpen, setUtilityOpen] = useState(false);

  // Rest timer (starts hidden until tapped or a set is checked; wall-clock safe on iOS background)
  const [timerBarVisible, setTimerBarVisible] = useState(false);
  const [timerDuration, setTimerDuration] = useState(90);
  const [timerRemaining, setTimerRemaining] = useState(90);
  const [timerActive, setTimerActive] = useState(false);
  const timerEndAtRef = useRef<number | null>(null);

  // Cloud Auto-Sync state
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "synced" | "offline" | "conflict"
  >("idle");
  const stateRef = useRef(state);
  stateRef.current = state;
  const syncInFlightRef = useRef(false);
  const lastAutoPullRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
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

  // Wall-clock countdown tick (accurate even if iPhone Safari suspends background tabs)
  useEffect(() => {
    if (!timerActive || !timerEndAtRef.current) return;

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

  const updateState = useCallback(
    (updater: (prev: WatWeightState) => WatWeightState) => {
      setState((prev) => {
        const next = updater(prev);
        return {
          ...next,
          syncMeta: {
            ...next.syncMeta,
            lastModifiedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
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

  // Program actions
  const handleSelectTemplate = (template: ProgramTemplate) => {
    const hasLogged = state.days.some((d) =>
      d.exercises.some(
        (ex) =>
          (ex.weightVal && ex.weightVal !== "0") ||
          ex.repsVal !== "" ||
          ex.completedSets.some(Boolean)
      )
    );
    if (
      hasLogged &&
      !window.confirm(
        `ต้องการเปลี่ยนเป็น "${template.name}" ใช่ไหม?\n(ประวัติย้อนหลังยังอยู่ครบ แต่ค่าที่กรอกค้างไว้ในตารางปัจจุบันจะถูกรีเซ็ต)`
      )
    ) {
      return;
    }

    const nextDays = cloneProgramDays(template.days);
    updateState((prev) => ({
      ...prev,
      programId: template.id,
      programName: template.name,
      programSubtitle: template.subtitle,
      days: nextDays,
      activeDayId: nextDays[0]?.id || "",
      editRoutineMode: false,
      showProgramSetup: false,
    }));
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

    updateState((prev) => ({
      ...prev,
      programId: `custom_${Date.now()}`,
      programName: name,
      programSubtitle: subtitle,
      days: blankDays,
      activeDayId: blankDays[0].id,
      editRoutineMode: true,
      showProgramSetup: false,
    }));
    setActiveTab("workout");
    showToast(`สร้างโปรแกรม "${name}" (${dayCount} วัน) แล้ว`);
  };

  const handleImportJsonText = (rawText: string) => {
    try {
      const result = parseImportedJson(rawText);
      if (result.mode === "full_state" && result.statePatch) {
        setState({
          ...result.statePatch,
          showProgramSetup: false,
          syncMeta: {
            ...result.statePatch.syncMeta,
            lastModifiedAt: new Date().toISOString(),
          },
        });
        setUtilityOpen(false);
        setActiveTab("workout");
        showToast("นำเข้าข้อมูลสำรอง JSON เรียบร้อย");
      } else if (result.mode === "program_only" && result.days) {
        const nextDays = result.days;
        updateState((prev) => ({
          ...prev,
          programId: `ai_import_${Date.now()}`,
          programName: result.programName || "AI Program",
          programSubtitle:
            result.programSubtitle || "โปรแกรมที่นำเข้าจาก JSON",
          days: nextDays,
          activeDayId: nextDays[0]?.id || "",
          showProgramSetup: false,
          editRoutineMode: false,
        }));
        setUtilityOpen(false);
        setActiveTab("workout");
        showToast(`นำเข้าโปรแกรม "${result.programName}" แล้ว`);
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

    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.map((ex) => {
            if (ex.id !== exId) return ex;
            const nextSets = [...ex.completedSets];
            nextSets[setIdx] = !nextSets[setIdx];
            if (nextSets[setIdx]) {
              shouldStartRest = true;
            }
            return { ...ex, completedSets: nextSets };
          }),
        };
      }),
    }));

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
    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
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
      }),
    }));
  };

  const handleFillPreviousValues = (
    exId: string,
    weight: number,
    reps: number
  ) => {
    if (!activeDay) return;
    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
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
      }),
    }));
    showToast("กรอกค่าจากครั้งล่าสุดให้แล้ว");
  };

  const handleMoveExercise = (exId: string, delta: -1 | 1) => {
    if (!activeDay) return;
    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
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
      }),
    }));
  };

  const handleDeleteExercise = (exId: string) => {
    if (!activeDay) return;
    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== activeDay.id) return d;
        return {
          ...d,
          exercises: d.exercises.filter((e) => e.id !== exId),
        };
      }),
    }));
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

    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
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
      }),
    }));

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

    updateState((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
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
      }),
    }));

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
      updateState((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.id === activeDay.id
            ? {
                ...d,
                tabLabel: payload.tabLabel,
                title: payload.title,
                focus: payload.focus || "ตารางที่ออกแบบเอง",
              }
            : d
        ),
      }));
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
      updateState((prev) => ({
        ...prev,
        days: [...prev.days, newDay],
        activeDayId: newDay.id,
      }));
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

    updateState((prev) => ({
      ...prev,
      days: remaining,
      activeDayId: fallback.id,
    }));
    showToast("ลบวันออกแล้ว");
  };

  // Finish session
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
      id: `sess-${Date.now()}`,
      date: new Date().toISOString(),
      day: activeDay.title,
      program: state.programName,
      volume: Math.round(vol),
      items,
    };

    updateState((prev) => ({
      ...prev,
      history: [...prev.history, newLog].slice(-400),
      days: prev.days.map((d) => {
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
      }),
    }));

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
    updateState((prev) => ({
      ...prev,
      history: prev.history.map((h) => (h.id === updated.id ? updated : h)),
    }));
    showToast("แก้ไขประวัติเรียบร้อย");
  };

  const handleDeleteHistorySession = (sessionId: string) => {
    updateState((prev) => ({
      ...prev,
      history: prev.history.filter((h) => h.id !== sessionId),
    }));
    showToast("ลบรายการประวัติแล้ว");
  };

  // Bodyweight log
  const handleAddWeight = (weight: number, note: string) => {
    updateState((prev) => ({
      ...prev,
      quickWeights: [
        {
          id: `bw-${Date.now()}`,
          weight,
          note,
          date: new Date().toISOString(),
        },
        ...prev.quickWeights,
      ].slice(0, 120),
    }));
    showToast(`บันทึกน้ำหนัก ${weight.toFixed(1)} kg แล้ว`);
  };

  const handleRemoveWeight = (id: string) => {
    updateState((prev) => ({
      ...prev,
      quickWeights: prev.quickWeights.filter((w) => w.id !== id),
    }));
  };

  // Profile & Channel Sync handlers
  const handleUpdateProfile = (profile: UserProfile) => {
    updateState((prev) => ({ ...prev, profile }));
  };

  const handleDisconnectChannel = () => {
    setSyncStatus("idle");
    updateState((prev) => ({
      ...prev,
      syncMeta: {
        ...prev.syncMeta,
        roomId: undefined,
        roomKey: "",
        hasPin: false,
        sessionToken: undefined,
        lastSyncedAt: null,
      },
    }));
    showToast("ออกจากช่องซิงก์แล้ว (ข้อมูลในเครื่องยังอยู่)");
  };

  const handlePullChannel = async ({
    roomId,
    roomKey,
    pin,
  }: {
    roomId?: string;
    roomKey: string;
    pin: string;
  }): Promise<boolean> => {
    try {
      setSyncStatus("syncing");
      const res = await fetch("/api/sync/pull", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          roomKey,
          pin,
          sessionToken: stateRef.current.syncMeta.sessionToken,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        roomId?: string;
        roomName?: string;
        message?: string;
        payload?: unknown;
        updatedAt?: string;
        hasPin?: boolean;
        sessionToken?: string;
      };
      if (!res.ok || !data.ok || !data.payload) {
        setSyncStatus("idle");
        showToast(data.message || "ดึงข้อมูลจากช่องไม่สำเร็จ");
        return false;
      }

      const sanitized = sanitizeFullState(data.payload);
      const syncedAt = data.updatedAt || new Date().toISOString();
      setState({
        ...sanitized,
        showProgramSetup: false,
        syncMeta: {
          roomId: data.roomId || roomId,
          roomKey: data.roomName || roomKey.trim(),
          hasPin: Boolean(data.hasPin),
          sessionToken: data.sessionToken,
          lastSyncedAt: syncedAt,
          lastModifiedAt: syncedAt,
        },
      });
      setSyncStatus("synced");
      showToast(`เข้าช่อง "${data.roomName || roomKey}" และโหลดข้อมูลแล้ว`);
      return true;
    } catch {
      setSyncStatus("offline");
      showToast("เชื่อมต่อคลาวด์ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต");
      return false;
    }
  };

  const handlePushChannel = async ({
    roomId,
    roomKey,
    pin,
    newPin,
    createOnly,
    forceOverwrite,
  }: {
    roomId?: string;
    roomKey: string;
    pin: string;
    newPin?: string;
    createOnly?: boolean;
    forceOverwrite?: boolean;
  }): Promise<{
    ok: boolean;
    conflict?: boolean;
    cloudUpdatedAt?: string;
  }> => {
    try {
      setSyncStatus("syncing");
      const currentState = stateRef.current;
      const res = await fetch("/api/sync/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          roomKey,
          pin,
          sessionToken: createOnly ? undefined : currentState.syncMeta.sessionToken,
          newPin: newPin || undefined,
          createOnly,
          payload: {
            ...currentState,
            syncMeta: { ...currentState.syncMeta, sessionToken: undefined },
          },
          expectedUpdatedAt: currentState.syncMeta.lastSyncedAt,
          forceOverwrite,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        roomId?: string;
        roomName?: string;
        message?: string;
        updatedAt?: string;
        hasPin?: boolean;
        sessionToken?: string;
        cloudUpdatedAt?: string;
      };

      if (res.status === 409 && data.code === "CONFLICT") {
        setSyncStatus("conflict");
        return {
          ok: false,
          conflict: true,
          cloudUpdatedAt: data.cloudUpdatedAt,
        };
      }

      if (!res.ok || !data.ok) {
        setSyncStatus("idle");
        showToast(data.message || "บันทึกขึ้นช่องไม่สำเร็จ");
        return { ok: false };
      }

      const syncedAt = data.updatedAt || new Date().toISOString();
      setState((prev) => ({
        ...prev,
        syncMeta: {
          roomId: data.roomId || roomId,
          roomKey: data.roomName || roomKey.trim(),
          hasPin: Boolean(data.hasPin),
          sessionToken: data.sessionToken || prev.syncMeta.sessionToken,
          lastSyncedAt: syncedAt,
          lastModifiedAt: syncedAt,
        },
      }));
      setSyncStatus("synced");
      showToast(`เซฟข้อมูลขึ้นช่อง "${data.roomName || roomKey}" แล้ว`);
      return { ok: true };
    } catch {
      setSyncStatus("offline");
      showToast("เชื่อมต่อคลาวด์ไม่สำเร็จ");
      return { ok: false };
    }
  };

  // Auto-Pull on app open / focus when connected to a channel
  const runAutoPullCheck = useCallback(async () => {
    if (!hydrated || syncInFlightRef.current) return;
    const s = stateRef.current;
    if (!s.syncMeta.roomKey) return;
    if (s.syncMeta.hasPin && !s.syncMeta.sessionToken) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    const modMs = new Date(s.syncMeta.lastModifiedAt).getTime();
    const syncMs = s.syncMeta.lastSyncedAt
      ? new Date(s.syncMeta.lastSyncedAt).getTime()
      : 0;
    if (modMs > syncMs + 500) return;

    const now = Date.now();
    if (now - lastAutoPullRef.current < 15_000) return;
    lastAutoPullRef.current = now;

    syncInFlightRef.current = true;
    try {
      const res = await fetch("/api/sync/pull", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: s.syncMeta.roomId,
          roomKey: s.syncMeta.roomKey,
          sessionToken: s.syncMeta.sessionToken,
          knownUpdatedAt: s.syncMeta.lastSyncedAt,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        upToDate?: boolean;
        roomId?: string;
        roomName?: string;
        payload?: unknown;
        updatedAt?: string;
        hasPin?: boolean;
        sessionToken?: string;
      };
      if (!data.ok) return;

      if (data.upToDate) {
        setSyncStatus("synced");
        return;
      }

      if (data.payload) {
        // Re-check local dirty right before applying remote payload
        const latestLocal = stateRef.current;
        const latestMod = new Date(
          latestLocal.syncMeta.lastModifiedAt
        ).getTime();
        const latestSync = latestLocal.syncMeta.lastSyncedAt
          ? new Date(latestLocal.syncMeta.lastSyncedAt).getTime()
          : 0;
        if (latestMod > latestSync + 500) {
          setSyncStatus("conflict");
          return;
        }

        const sanitized = sanitizeFullState(data.payload);
        const syncedAt = data.updatedAt || new Date().toISOString();
        setState({
          ...sanitized,
          showProgramSetup: false,
          syncMeta: {
            roomId: data.roomId || latestLocal.syncMeta.roomId,
            roomKey: data.roomName || latestLocal.syncMeta.roomKey,
            hasPin: Boolean(data.hasPin),
            sessionToken:
              data.sessionToken || latestLocal.syncMeta.sessionToken,
            lastSyncedAt: syncedAt,
            lastModifiedAt: syncedAt,
          },
        });
        setSyncStatus("synced");
        showToast("ดึงข้อมูลล่าสุดจากช่องอัตโนมัติแล้ว");
      }
    } catch {
      setSyncStatus("offline");
    } finally {
      syncInFlightRef.current = false;
    }
  }, [hydrated, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    runAutoPullCheck();
    const onFocus = () => runAutoPullCheck();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [hydrated, runAutoPullCheck]);

  // Smart Debounced Auto-Push (3s after last edit)
  useEffect(() => {
    if (!hydrated) return;
    const { roomKey, hasPin, sessionToken, lastModifiedAt, lastSyncedAt } =
      state.syncMeta;
    if (!roomKey) {
      setSyncStatus("idle");
      return;
    }
    if (hasPin && !sessionToken) return;

    const modMs = new Date(lastModifiedAt).getTime();
    const syncMs = lastSyncedAt ? new Date(lastSyncedAt).getTime() : 0;
    if (modMs <= syncMs + 500) {
      setSyncStatus((prev) => (prev === "conflict" ? prev : "synced"));
      return;
    }

    const pushNow = async () => {
      if (syncInFlightRef.current) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSyncStatus("offline");
        return;
      }

      const snap = stateRef.current;
      if (!snap.syncMeta.roomKey) return;
      if (snap.syncMeta.hasPin && !snap.syncMeta.sessionToken) return;

      syncInFlightRef.current = true;
      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/sync/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId: snap.syncMeta.roomId,
            roomKey: snap.syncMeta.roomKey,
            sessionToken: snap.syncMeta.sessionToken,
            payload: {
              ...snap,
              syncMeta: { ...snap.syncMeta, sessionToken: undefined },
            },
            expectedUpdatedAt: snap.syncMeta.lastSyncedAt,
            forceOverwrite: false,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          code?: string;
          roomId?: string;
          roomName?: string;
          updatedAt?: string;
          hasPin?: boolean;
          sessionToken?: string;
        };

        if (res.status === 409 && data.code === "CONFLICT") {
          setSyncStatus("conflict");
          showToast("พบข้อมูลใหม่กว่าบนคลาวด์ กดที่ช่องซิงก์เพื่อเลือก");
          return;
        }

        if (res.ok && data.ok) {
          const syncedAt = data.updatedAt || new Date().toISOString();
          setState((prev) => {
            const editedDuringSync =
              new Date(prev.syncMeta.lastModifiedAt).getTime() >
              new Date(snap.syncMeta.lastModifiedAt).getTime();
            return {
              ...prev,
              syncMeta: {
                ...prev.syncMeta,
                roomId: data.roomId || prev.syncMeta.roomId,
                roomKey: data.roomName || prev.syncMeta.roomKey,
                hasPin: Boolean(data.hasPin),
                sessionToken: data.sessionToken || prev.syncMeta.sessionToken,
                lastSyncedAt: syncedAt,
                lastModifiedAt: editedDuringSync
                  ? prev.syncMeta.lastModifiedAt
                  : syncedAt,
              },
            };
          });
          setSyncStatus("synced");
        } else if (res.status === 401) {
          // Session token invalidated (e.g., PIN changed)
          setState((prev) => ({
            ...prev,
            syncMeta: { ...prev.syncMeta, sessionToken: undefined },
          }));
          setSyncStatus("idle");
        }
      } catch {
        setSyncStatus("offline");
      } finally {
        syncInFlightRef.current = false;
      }
    };

    const timer = setTimeout(pushNow, 3000);
    window.addEventListener("online", pushNow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", pushNow);
    };
  }, [
    hydrated,
    state.syncMeta.lastModifiedAt,
    state.syncMeta.lastSyncedAt,
    state.syncMeta.roomKey,
    state.syncMeta.hasPin,
    state.syncMeta.sessionToken,
    showToast,
  ]);

  const handleResetCurrentProgram = () => {
    const tpl = getProgramTemplateById(state.programId);
    if (tpl) {
      const resetDays = cloneProgramDays(tpl.days);
      updateState((prev) => ({
        ...prev,
        days: resetDays,
        activeDayId: resetDays[0]?.id || "",
        editRoutineMode: false,
      }));
      showToast(`คืนค่าตาราง "${tpl.name}" แล้ว`);
    } else {
      updateState((prev) => ({
        ...prev,
        days: prev.days.map((d) => ({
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
        })),
      }));
      showToast("ล้างค่าที่กรอกค้างไว้เรียบร้อย");
    }
  };

  const profileBadge = state.profile.displayName
    ? state.profile.displayName
    : null;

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
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-base font-extrabold tracking-tight text-ink-primary">
                  Wat-Weight
                </h1>
                {profileBadge && (
                  <span className="truncate rounded bg-paper-subtle px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
                    {profileBadge}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] font-semibold text-ink-secondary">
                {state.programName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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
              onClick={() => setUtilityOpen(true)}
              className={`tap-btn inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                syncStatus === "conflict"
                  ? "border-amber-400 bg-amber-50 text-amber-900"
                  : state.syncMeta.roomKey
                    ? "border-emerald-700/35 bg-emerald-50 text-emerald-800"
                    : "border-paper-lineStrong bg-paper-card text-ink-primary hover:border-court"
              }`}
              aria-label="เลือกช่องซิงก์คลาวด์และตั้งค่า"
            >
              <Cloud
                className={`h-4 w-4 shrink-0 ${
                  syncStatus === "syncing" ? "animate-pulse" : ""
                }`}
                aria-hidden="true"
              />
              <span className="max-w-[96px] truncate">
                {syncStatus === "syncing"
                  ? "กำลังซิงก์..."
                  : syncStatus === "conflict"
                    ? "ข้อมูลชนกัน"
                    : state.syncMeta.roomKey || "ซิงก์ช่อง"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content by Bottom Tab */}
      {activeTab === "programs" ? (
        <ProgramSetupView
          currentProgramId={state.programId}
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
                  onClick={() =>
                    updateState((prev) => ({ ...prev, activeDayId: day.id }))
                  }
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
                      updateState((prev) => ({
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

            {/* Natural-flow Add Exercise Button at bottom of list */}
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

      <SyncAndUtilityModal
        open={utilityOpen}
        state={state}
        onClose={() => setUtilityOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onDisconnectChannel={handleDisconnectChannel}
        onPullChannel={handlePullChannel}
        onPushChannel={handlePushChannel}
        onImportJsonText={handleImportJsonText}
        onResetCurrentProgram={handleResetCurrentProgram}
        onToast={showToast}
      />
    </div>
  );
}
