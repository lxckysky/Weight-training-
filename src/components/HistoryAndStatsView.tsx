"use client";

import { Check, Download, Pencil, Scale, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppFooter } from "@/components/AppFooter";
import { findCatalogExerciseByName, MUSCLE_LABELS } from "@/data/exercises";
import {
  calcE1rm,
  exportHistoryToCsv,
  formatShortDate,
} from "@/lib/workoutHelpers";
import type {
  HistoryItem,
  MuscleGroup,
  QuickWeightEntry,
  WorkoutSessionLog,
} from "@/types/workout";

interface HistoryAndStatsViewProps {
  history: WorkoutSessionLog[];
  quickWeights: QuickWeightEntry[];
  targetWeightKg: number | null;
  onAddWeight: (weight: number, note: string) => void;
  onRemoveWeight: (id: string) => void;
  onUpdateSession: (updated: WorkoutSessionLog) => void;
  onDeleteSession: (sessionId: string) => void;
  onToast: (msg: string) => void;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function HistoryAndStatsView({
  history,
  quickWeights,
  targetWeightKg,
  onAddWeight,
  onRemoveWeight,
  onUpdateSession,
  onDeleteSession,
  onToast,
}: HistoryAndStatsViewProps) {
  const [bwInput, setBwInput] = useState("");
  const [bwNoteInput, setBwNoteInput] = useState("");

  const [selectedEx, setSelectedEx] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [draftDay, setDraftDay] = useState("");
  const [draftDateLocal, setDraftDateLocal] = useState("");
  const [draftItems, setDraftItems] = useState<HistoryItem[]>([]);

  const exerciseNames = useMemo(() => {
    const seen = new Set<string>();
    history.forEach((h) => {
      h.items.forEach((it) => {
        if (it.name) seen.add(it.name);
      });
    });
    return Array.from(seen);
  }, [history]);

  useEffect(() => {
    if (exerciseNames.length > 0 && !exerciseNames.includes(selectedEx)) {
      setSelectedEx(exerciseNames[0]);
    }
  }, [exerciseNames, selectedEx]);

  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 86_400_000;
    const last7Sessions = history.filter(
      (h) => now - new Date(h.date).getTime() <= sevenDaysMs
    );
    const totalVol = history.reduce((acc, h) => acc + (h.volume || 0), 0);

    const muscleSets: Partial<Record<MuscleGroup, number>> = {};
    last7Sessions.forEach((h) => {
      h.items.forEach((it) => {
        const matched = findCatalogExerciseByName(it.name);
        if (matched) {
          muscleSets[matched.muscle] =
            (muscleSets[matched.muscle] || 0) + (it.sets || 0);
        }
      });
    });

    const sortedMuscles = (Object.keys(muscleSets) as MuscleGroup[]).sort(
      (a, b) => (muscleSets[b] || 0) - (muscleSets[a] || 0)
    );

    const chartPoints: { date: string; val: number }[] = [];
    if (selectedEx) {
      history.forEach((h) => {
        h.items.forEach((it) => {
          if (it.name === selectedEx) {
            const val = calcE1rm(it.weight, it.reps);
            if (val > 0) chartPoints.push({ date: h.date, val });
          }
        });
      });
    }

    return {
      totalSessions: history.length,
      last7Count: last7Sessions.length,
      totalVolumeTons: Math.round((totalVol / 1000) * 10) / 10,
      muscleSets,
      sortedMuscles,
      chartPoints,
    };
  }, [history, selectedEx]);

  const latestWeight = quickWeights[0]?.weight ?? null;
  const firstWeight =
    quickWeights.length > 1
      ? quickWeights[quickWeights.length - 1].weight
      : null;

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(bwInput);
    if (!Number.isFinite(num) || num <= 0) {
      onToast("กรุณากรอกน้ำหนักตัวเป็นตัวเลข");
      return;
    }
    onAddWeight(Number(num.toFixed(1)), bwNoteInput.trim());
    setBwInput("");
    setBwNoteInput("");
  };

  const startEditing = (session: WorkoutSessionLog) => {
    setConfirmDeleteId(null);
    setEditingId(session.id);
    setDraftDay(session.day);
    setDraftDateLocal(toDatetimeLocalValue(session.date));
    setDraftItems(session.items.map((it) => ({ ...it })));
  };

  const handleDraftItemChange = (
    idx: number,
    field: keyof HistoryItem,
    raw: string
  ) => {
    setDraftItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === "name") return { ...item, name: raw };
        const num = Math.max(0, parseFloat(raw) || 0);
        return { ...item, [field]: num };
      })
    );
  };

  const handleSaveEdit = (original: WorkoutSessionLog) => {
    const cleanedItems = draftItems.filter((it) => it.name.trim().length > 0);
    const recomputedVolume = cleanedItems.reduce(
      (sum, it) => sum + it.weight * it.reps * it.sets,
      0
    );
    const parsedDate = draftDateLocal
      ? new Date(draftDateLocal)
      : new Date(original.date);

    onUpdateSession({
      ...original,
      day: draftDay.trim() || original.day,
      date: Number.isNaN(parsedDate.getTime())
        ? original.date
        : parsedDate.toISOString(),
      volume: Math.round(recomputedVolume),
      items: cleanedItems,
    });
    setEditingId(null);
  };

  const recentSessions = [...history].reverse();

  return (
    <section className="safe-main mx-auto max-w-2xl space-y-4 pt-4">
      {/* Body Weight Tracker Card (moved here to keep Workout screen clean) */}
      <div className="rounded-2xl border border-paper-line bg-paper-card p-4 shadow-[0_1px_2px_rgba(22,22,21,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-court" aria-hidden="true" />
            <span className="text-sm font-extrabold text-ink-primary">
              น้ำหนักตัว
            </span>
            <span className="rounded-md bg-paper-subtle px-2 py-0.5 text-xs font-extrabold text-ink-primary tabular-nums">
              {latestWeight !== null
                ? `${latestWeight.toFixed(1)} kg`
                : "ยังไม่บันทึก"}
            </span>
            {latestWeight !== null && firstWeight !== null && (
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  latestWeight - firstWeight > 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-paper-subtle text-ink-secondary"
                }`}
              >
                {latestWeight - firstWeight > 0 ? "+" : ""}
                {(latestWeight - firstWeight).toFixed(1)} kg
              </span>
            )}
          </div>
          {targetWeightKg && (
            <span className="text-xs font-bold text-ink-muted tabular-nums">
              เป้าหมาย {targetWeightKg.toFixed(1)} kg
            </span>
          )}
        </div>

        <form
          onSubmit={handleWeightSubmit}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={bwInput}
            onChange={(e) => setBwInput(e.target.value)}
            placeholder="น้ำหนัก (kg)"
            aria-label="น้ำหนักตัววันนี้ (kg)"
            className="h-11 w-32 rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-bold text-ink-primary tabular-nums focus:border-court focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={bwNoteInput}
            onChange={(e) => setBwNoteInput(e.target.value)}
            placeholder="โน้ต เช่น เช้า / หลังซ้อม"
            aria-label="โน้ตน้ำหนักตัว"
            className="h-11 min-w-[130px] flex-1 rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="tap-btn rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
          >
            บันทึก
          </button>
        </form>

        {quickWeights.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {quickWeights.slice(0, 8).map((entry) => (
              <span
                key={entry.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-paper-line bg-paper-bg px-2 py-1 text-[11px] font-bold text-ink-primary tabular-nums"
              >
                <span>
                  {entry.weight.toFixed(1)} kg · {formatShortDate(entry.date)}
                  {entry.note ? ` · ${entry.note}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveWeight(entry.id)}
                  className="text-ink-muted hover:text-red-600"
                  aria-label="ลบรายการน้ำหนัก"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* History & Stats Card */}
      <div className="space-y-4 rounded-2xl border border-paper-line bg-paper-card p-4 shadow-[0_1px_2px_rgba(22,22,21,0.04)]">
        <div>
          <h2 className="text-base font-extrabold text-ink-primary">
            ประวัติ &amp; สถิติย้อนหลัง
          </h2>
          <p className="text-xs text-ink-secondary">
            ดูพัฒนาการ และกดแก้ไขหรือลบรายการที่บันทึกผิดได้ตลอดเวลา
          </p>
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-paper-lineStrong p-6 text-center text-xs text-ink-secondary">
            ยังไม่มีประวัติการซ้อม — เมื่อซ้อมเสร็จให้กดปุ่ม &ldquo;✓ จบเซสชัน&rdquo;
            ในหน้าซ้อมวันนี้
          </div>
        ) : (
          <>
            {/* Summary Tiles */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-paper-subtle p-2.5">
                <div className="text-lg font-extrabold tabular-nums">
                  {stats.totalSessions}
                </div>
                <div className="text-[11px] font-bold text-ink-secondary">
                  เซสชันทั้งหมด
                </div>
              </div>
              <div className="rounded-xl bg-paper-subtle p-2.5">
                <div className="text-lg font-extrabold tabular-nums">
                  {stats.last7Count}
                </div>
                <div className="text-[11px] font-bold text-ink-secondary">
                  7 วันล่าสุด
                </div>
              </div>
              <div className="rounded-xl bg-paper-subtle p-2.5">
                <div className="text-lg font-extrabold tabular-nums">
                  {stats.totalVolumeTons}t
                </div>
                <div className="text-[11px] font-bold text-ink-secondary">
                  Volume รวม
                </div>
              </div>
            </div>

            {/* 7-day Muscle Volume */}
            {stats.sortedMuscles.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-paper-line bg-paper-bg p-3">
                <div className="text-xs font-extrabold text-ink-secondary">
                  เซ็ตต่อกล้ามเนื้อ (7 วันล่าสุด)
                </div>
                {stats.sortedMuscles.map((m) => {
                  const sets = stats.muscleSets[m] || 0;
                  const pct = Math.min(100, (sets / 20) * 100);
                  return (
                    <div key={m} className="flex items-center gap-2 text-xs">
                      <span className="w-24 shrink-0 truncate font-bold text-ink-primary">
                        {MUSCLE_LABELS[m]}
                      </span>
                      <div className="h-2.5 flex-1 rounded-full bg-paper-subtle">
                        <div
                          className="h-2.5 rounded-full bg-court"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right font-bold tabular-nums">
                        {sets}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* e1RM Chart */}
            {exerciseNames.length > 0 && (
              <div className="space-y-2 rounded-xl border border-paper-line bg-paper-bg p-3">
                <div className="text-xs font-extrabold text-ink-secondary">
                  พัฒนาการรายท่า (e1RM ประมาณ)
                </div>
                <select
                  value={selectedEx}
                  onChange={(e) => setSelectedEx(e.target.value)}
                  aria-label="เลือกท่าสำหรับดูกราฟพัฒนาการ"
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-sm font-semibold text-ink-primary focus:border-court focus:outline-none"
                >
                  {exerciseNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>

                {stats.chartPoints.length === 0 ? (
                  <p className="text-xs text-ink-secondary">
                    ท่านี้ยังไม่มีข้อมูลน้ำหนัก x จำนวนครั้ง
                  </p>
                ) : (
                  <E1rmChart points={stats.chartPoints} />
                )}
              </div>
            )}

            {/* Session List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-ink-secondary">
                  รายการย้อนหลัง ({recentSessions.length})
                </span>
                <span className="text-[11px] font-semibold text-ink-muted">
                  แตะเพื่อดู / แก้ไข / ลบ
                </span>
              </div>

              {recentSessions.map((session) => {
                const isEditingThis = editingId === session.id;
                const isConfirmingDelete = confirmDeleteId === session.id;

                if (isEditingThis) {
                  return (
                    <div
                      key={session.id}
                      className="space-y-3 rounded-2xl border-2 border-court bg-paper-card p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-court">
                          กำลังแก้ไขรายการ
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-xs font-bold text-ink-secondary hover:text-ink-primary"
                        >
                          ยกเลิก
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-ink-secondary">
                            ชื่อวันซ้อม
                          </label>
                          <input
                            type="text"
                            value={draftDay}
                            onChange={(e) => setDraftDay(e.target.value)}
                            className="h-10 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-2.5 text-sm font-semibold text-ink-primary focus:border-court focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-ink-secondary">
                            วันที่ &amp; เวลา
                          </label>
                          <input
                            type="datetime-local"
                            value={draftDateLocal}
                            onChange={(e) => setDraftDateLocal(e.target.value)}
                            className="h-10 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-2.5 text-sm font-semibold text-ink-primary focus:border-court focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        {draftItems.map((it, idx) => (
                          <div
                            key={it.id}
                            className="space-y-2 rounded-xl border border-paper-line bg-paper-bg p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={it.name}
                                onChange={(e) =>
                                  handleDraftItemChange(
                                    idx,
                                    "name",
                                    e.target.value
                                  )
                                }
                                aria-label="ชื่อท่า"
                                className="h-9 min-w-0 flex-1 rounded-lg border border-paper-lineStrong bg-paper-card px-2 text-xs font-bold text-ink-primary focus:border-court focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftItems((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                                aria-label="ลบท่านี้ออกจากเซสชัน"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5">
                              <div>
                                <label className="block text-[10px] font-bold text-ink-secondary">
                                  น้ำหนัก (kg)
                                </label>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  step="0.5"
                                  value={it.weight}
                                  onChange={(e) =>
                                    handleDraftItemChange(
                                      idx,
                                      "weight",
                                      e.target.value
                                    )
                                  }
                                  className="h-9 w-full rounded-lg border border-paper-lineStrong bg-paper-card px-2 text-xs font-bold tabular-nums focus:border-court focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-ink-secondary">
                                  จำนวนครั้ง
                                </label>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  value={it.reps}
                                  onChange={(e) =>
                                    handleDraftItemChange(
                                      idx,
                                      "reps",
                                      e.target.value
                                    )
                                  }
                                  className="h-9 w-full rounded-lg border border-paper-lineStrong bg-paper-card px-2 text-xs font-bold tabular-nums focus:border-court focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-ink-secondary">
                                  เซ็ตที่ทำได้
                                </label>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  value={it.sets}
                                  onChange={(e) =>
                                    handleDraftItemChange(
                                      idx,
                                      "sets",
                                      e.target.value
                                    )
                                  }
                                  className="h-9 w-full rounded-lg border border-paper-lineStrong bg-paper-card px-2 text-xs font-bold tabular-nums focus:border-court focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-bg px-3.5 text-xs font-bold text-ink-secondary"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(session)}
                          className="tap-btn inline-flex items-center gap-1 rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>บันทึกการแก้ไข</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <details
                    key={session.id}
                    className="rounded-xl border border-paper-line bg-paper-bg p-3"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-2 text-xs font-extrabold text-ink-primary">
                      <span className="min-w-0 truncate">
                        {formatShortDate(session.date)} · {session.day}
                      </span>
                      <span className="shrink-0 text-ink-secondary tabular-nums">
                        {session.volume} kg
                      </span>
                    </summary>

                    <div className="mt-2.5 space-y-2 border-t border-paper-line pt-2.5">
                      <div className="text-[11px] font-semibold text-ink-muted">
                        โปรแกรม: {session.program}
                      </div>
                      <ul className="space-y-1 text-xs text-ink-secondary tabular-nums">
                        {session.items.map((it) => (
                          <li key={it.id}>
                            • {it.name} —{" "}
                            {it.weight > 0 ? `${it.weight} kg` : "BW"} x{" "}
                            {it.reps} · {it.sets}/{it.setsTotal} เซ็ต
                          </li>
                        ))}
                      </ul>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => startEditing(session)}
                          className="tap-btn inline-flex items-center gap-1 rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-xs font-bold text-ink-primary hover:border-court"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>แก้ไขตัวเลข</span>
                        </button>

                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSession(session.id);
                                setConfirmDeleteId(null);
                              }}
                              className="tap-btn rounded-xl bg-red-700 px-3 text-xs font-extrabold text-white"
                            >
                              ยืนยันลบรายการนี้
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-xs font-bold text-ink-secondary"
                            >
                              ยกเลิก
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(session.id)}
                            className="tap-btn inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>ลบ</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => exportHistoryToCsv(history)}
              className="tap-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>ส่งออกประวัติเป็น CSV</span>
            </button>
          </>
        )}
      </div>

      <AppFooter />
    </section>
  );
}

function E1rmChart({ points }: { points: { date: string; val: number }[] }) {
  const W = 320;
  const H = 110;
  const values = points.map((p) => p.val);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? W / 2
        : 14 + (i * (W - 28)) / (points.length - 1);
    const y = H - 16 - ((p.val - min) / span) * (H - 34);
    return { x, y };
  });

  const polylinePoints = coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="กราฟพัฒนาการ e1RM"
      >
        <polyline
          fill="none"
          stroke="#D94E1F"
          strokeWidth="2.5"
          points={polylinePoints}
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x.toFixed(1)}
            cy={c.y.toFixed(1)}
            r="3.5"
            fill="#D94E1F"
          />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] font-bold text-ink-secondary tabular-nums">
        <span>
          {formatShortDate(points[0].date)} · {points[0].val.toFixed(1)}
        </span>
        <span>Best {max.toFixed(1)} kg</span>
        <span>
          {formatShortDate(points[points.length - 1].date)} ·{" "}
          {points[points.length - 1].val.toFixed(1)}
        </span>
      </div>
    </div>
  );
}
