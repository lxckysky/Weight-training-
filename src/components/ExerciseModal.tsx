"use client";

import { ArrowLeftRight, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CategoryBadge } from "@/components/CategoryBadge";
import {
  EQUIP_LABELS,
  EXERCISE_CATALOG,
  getSuggestedSubstitutes,
  MUSCLE_LABELS,
} from "@/data/exercises";
import type {
  CatalogExercise,
  DayExercise,
  EquipmentType,
  ExerciseCategory,
  MuscleGroup,
} from "@/types/workout";

interface ExerciseModalProps {
  open: boolean;
  dayTitle: string;
  editingExercise: DayExercise | null;
  swapTargetExercise: DayExercise | null;
  onClose: () => void;
  onPickCatalog: (
    catalogEx: CatalogExercise,
    setsCount: number,
    repsText: string
  ) => void;
  onSaveCustom: (payload: {
    editId?: string;
    name: string;
    category: ExerciseCategory;
    setsCount: number;
    target: string;
    lastStat: string;
    note: string;
  }) => void;
}

const QUICK_REPS = [
  "4-6",
  "6-8",
  "8-10",
  "10-12",
  "12-15",
  "ข้างละ 8-10",
  "30-45วิ",
];

export function ExerciseModal({
  open,
  dayTitle,
  editingExercise,
  swapTargetExercise,
  onClose,
  onPickCatalog,
  onSaveCustom,
}: ExerciseModalProps) {
  const [tab, setTab] = useState<"catalog" | "custom">("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [catFilter, setCatFilter] = useState<"ALL" | ExerciseCategory>("ALL");
  const [muscleFilter, setMuscleFilter] = useState<"ALL" | MuscleGroup>("ALL");
  const [equipFilter, setEquipFilter] = useState<"ALL" | EquipmentType>("ALL");

  const [quickSets, setQuickSets] = useState(3);
  const [quickReps, setQuickReps] = useState("8-10");

  // Custom / edit form state
  const [nameInput, setNameInput] = useState("");
  const [catInput, setCatInput] = useState<ExerciseCategory>("GYM");
  const [setsInput, setSetsInput] = useState(3);
  const [targetInput, setTargetInput] = useState("8-10 x 3");
  const [latestInput, setLatestInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  useEffect(() => {
    if (!open) return;

    if (editingExercise) {
      setTab("custom");
      setNameInput(editingExercise.name);
      setCatInput(editingExercise.category);
      setSetsInput(editingExercise.setsCount || 3);
      setTargetInput(editingExercise.target || "8-10 x 3");
      setLatestInput(editingExercise.lastStat || "");
      setNoteInput(editingExercise.note || "");
      return;
    }

    setTab("catalog");
    setSearchQuery("");
    setCatFilter("ALL");
    setEquipFilter("ALL");

    if (swapTargetExercise) {
      setQuickSets(swapTargetExercise.setsCount || 3);
      const cleanTarget = swapTargetExercise.target.split(" x ")[0]?.trim();
      setQuickReps(cleanTarget || "8-10");
      setMuscleFilter("ALL");
    } else {
      setQuickSets(3);
      setQuickReps("8-10");
      setMuscleFilter("ALL");
    }

    setNameInput("");
    setCatInput("GYM");
    setSetsInput(3);
    setTargetInput("8-10 x 3");
    setLatestInput("");
    setNoteInput("");
  }, [open, editingExercise, swapTargetExercise]);

  const substitutes = useMemo(() => {
    if (!swapTargetExercise) return { direct: [], sameMuscle: [] };
    return getSuggestedSubstitutes(
      swapTargetExercise.name,
      swapTargetExercise.catalogId
    );
  }, [swapTargetExercise]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXERCISE_CATALOG.filter((item) => {
      if (catFilter !== "ALL" && item.category !== catFilter) return false;
      if (muscleFilter !== "ALL" && item.muscle !== muscleFilter) return false;
      if (equipFilter !== "ALL" && item.equip !== equipFilter) return false;
      if (!q) return true;
      const haystack = `${item.name} ${MUSCLE_LABELS[item.muscle]} ${EQUIP_LABELS[item.equip]} ${item.secondary || ""} ${item.tip || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, catFilter, muscleFilter, equipFilter]);

  if (!open) return null;

  const isSwapping = Boolean(swapTargetExercise);
  const isEditing = Boolean(editingExercise);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    const trimmedTarget = targetInput.trim() || "8-10";
    const formattedTarget = trimmedTarget.includes("x")
      ? trimmedTarget
      : `${trimmedTarget} x ${setsInput}`;

    onSaveCustom({
      editId: editingExercise?.id,
      name: nameInput.trim(),
      category: catInput,
      setsCount: setsInput,
      target: formattedTarget,
      lastStat: latestInput.trim(),
      note: noteInput.trim(),
    });
  };

  const quickPreview = quickReps.includes("x")
    ? quickReps
    : `${quickReps} x ${quickSets}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ex-modal-title"
    >
      <div className="safe-modal max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-paper-line bg-paper-card pt-5 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-paper-line pb-3">
          <div className="min-w-0 pr-2">
            <h3
              id="ex-modal-title"
              className="truncate text-base font-extrabold text-ink-primary"
            >
              {isEditing
                ? `แก้ไขท่า · ${dayTitle}`
                : isSwapping
                  ? "สลับท่าที่เล่นแทนกันได้"
                  : `เพิ่มท่าในวันนี้ · ${dayTitle}`}
            </h3>
            <p className="truncate text-xs text-ink-secondary">
              {isSwapping
                ? `แทน "${swapTargetExercise?.name}" ด้วยท่าที่ได้กล้ามเนื้อใกล้เคียง`
                : isEditing
                  ? "ปรับชื่อ หมวด Gym/Home/Core จำนวนเซ็ต หรือหมายเหตุ"
                  : "ค้นหาจากคลังท่า แยก Gym / Home / Core หรือพิมพ์เพิ่มเอง"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-btn inline-flex w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-paper-subtle"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Switcher */}
        {!isEditing && (
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-paper-subtle p-1">
            <button
              type="button"
              onClick={() => setTab("catalog")}
              className={`tap-btn rounded-lg text-xs ${
                tab === "catalog"
                  ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                  : "font-bold text-ink-secondary"
              }`}
            >
              {isSwapping ? "ท่าทดแทน & คลังท่า" : "คลังท่า (ค้นหา/เลือก)"}
            </button>
            <button
              type="button"
              onClick={() => setTab("custom")}
              className={`tap-btn rounded-lg text-xs ${
                tab === "custom"
                  ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                  : "font-bold text-ink-secondary"
              }`}
            >
              พิมพ์เพิ่มท่าเอง
            </button>
          </div>
        )}

        {tab === "catalog" && !isEditing ? (
          <div className="mt-3.5 space-y-3">
            {/* Search Box */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อท่า เช่น Row, Squat, Plank, วิดพื้น..."
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg pl-10 pr-3.5 text-sm font-medium text-ink-primary placeholder:text-ink-muted focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            {/* Category Filter (ALL / GYM / HOME / CORE) */}
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "GYM", "HOME", "CORE"] as const).map((cat) => {
                const active = catFilter === cat;
                const label =
                  cat === "ALL"
                    ? "ทุกหมวด"
                    : cat === "HOME"
                      ? "HOME / BW"
                      : cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                      active
                        ? "bg-court text-white"
                        : "border border-paper-line bg-paper-bg text-ink-secondary hover:border-court"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Quick Sets & Reps Selector */}
            <div className="space-y-2 rounded-xl border border-paper-line bg-paper-bg p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-ink-primary">
                  ตั้งค่าเป้าหมายก่อน{isSwapping ? "สลับ" : "เพิ่ม"}
                </span>
                <span className="text-xs font-extrabold text-court tabular-nums">
                  {quickPreview}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuickSets(n)}
                    className={`min-h-[36px] rounded-lg border py-1 text-xs font-extrabold tabular-nums ${
                      quickSets === n
                        ? "border-court bg-court-soft text-court"
                        : "border-paper-lineStrong bg-paper-card text-ink-primary"
                    }`}
                  >
                    {n} เซ็ต
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setQuickReps(r)}
                    className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 py-1 text-xs tabular-nums ${
                      quickReps === r
                        ? "border-court bg-court-soft font-extrabold text-court"
                        : "border-paper-lineStrong bg-paper-card font-bold text-ink-primary"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Direct Swap Substitutes Section (only when swapping & no search query overriding) */}
            {isSwapping &&
              !searchQuery.trim() &&
              (substitutes.direct.length > 0 ||
                substitutes.sameMuscle.length > 0) && (
                <div className="space-y-2.5">
                  {substitutes.direct.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-court">
                        <ArrowLeftRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>ท่าทดแทนตรงจุด (แนะนำสำหรับสลับแทนกัน)</span>
                      </div>
                      {substitutes.direct
                        .filter(
                          (it) =>
                            catFilter === "ALL" || it.category === catFilter
                        )
                        .map((item) => (
                          <CatalogRow
                            key={`sub-${item.id}`}
                            item={item}
                            isSwapping={true}
                            highlighted={true}
                            onSelect={() =>
                              onPickCatalog(item, quickSets, quickReps)
                            }
                          />
                        ))}
                    </div>
                  )}

                  {substitutes.sameMuscle.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-ink-secondary">
                        ท่ากล้ามเนื้อส่วนเดียวกันอื่นๆ
                      </div>
                      {substitutes.sameMuscle
                        .filter(
                          (it) =>
                            catFilter === "ALL" || it.category === catFilter
                        )
                        .map((item) => (
                          <CatalogRow
                            key={`muscle-${item.id}`}
                            item={item}
                            isSwapping={true}
                            onSelect={() =>
                              onPickCatalog(item, quickSets, quickReps)
                            }
                          />
                        ))}
                    </div>
                  )}

                  <div className="border-t border-paper-line pt-2 text-xs font-extrabold text-ink-secondary">
                    หรือเลือกจากคลังท่าทั้งหมด
                  </div>
                </div>
              )}

            {/* Muscle & Equipment Filters */}
            <div className="space-y-1.5">
              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setMuscleFilter("ALL")}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                    muscleFilter === "ALL"
                      ? "bg-ink-primary text-paper-card"
                      : "border border-paper-line bg-paper-bg text-ink-secondary"
                  }`}
                >
                  ทุกส่วน
                </button>
                {(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMuscleFilter(m)}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                      muscleFilter === m
                        ? "bg-ink-primary text-paper-card"
                        : "border border-paper-line bg-paper-bg text-ink-secondary"
                    }`}
                  >
                    {MUSCLE_LABELS[m]}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setEquipFilter("ALL")}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                    equipFilter === "ALL"
                      ? "bg-ink-primary text-paper-card"
                      : "border border-paper-line bg-paper-bg text-ink-secondary"
                  }`}
                >
                  ทุกอุปกรณ์
                </button>
                {(Object.keys(EQUIP_LABELS) as EquipmentType[]).map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipFilter(eq)}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                      equipFilter === eq
                        ? "bg-ink-primary text-paper-card"
                        : "border border-paper-line bg-paper-bg text-ink-secondary"
                    }`}
                  >
                    {EQUIP_LABELS[eq]}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog List */}
            <div className="space-y-2">
              {filteredCatalog.length === 0 ? (
                <div className="rounded-xl border border-dashed border-paper-lineStrong bg-paper-bg p-4 text-center">
                  <p className="text-xs font-bold text-ink-primary">
                    ไม่พบท่า{searchQuery ? ` "${searchQuery}"` : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(searchQuery.trim());
                      setTab("custom");
                    }}
                    className="tap-btn mt-2 inline-flex items-center gap-1 rounded-xl bg-court px-3.5 text-xs font-extrabold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>พิมพ์เพิ่มท่านี้เอง</span>
                  </button>
                </div>
              ) : (
                filteredCatalog.map((item) => (
                  <CatalogRow
                    key={item.id}
                    item={item}
                    isSwapping={isSwapping}
                    onSelect={() => onPickCatalog(item, quickSets, quickReps)}
                  />
                ))
              )}
            </div>
          </div>
        ) : (
          /* Custom / Edit Exercise Form */
          <form onSubmit={handleCustomSubmit} className="mt-3.5 space-y-3">
            <div>
              <label
                htmlFor="ex-name-input"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                ชื่อท่า *
              </label>
              <input
                id="ex-name-input"
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="เช่น Incline Machine Press หรือ Copenhagen Plank"
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="ex-cat-select"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  หมวดท่า
                </label>
                <select
                  id="ex-cat-select"
                  value={catInput}
                  onChange={(e) =>
                    setCatInput(e.target.value as ExerciseCategory)
                  }
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                >
                  <option value="GYM">Gym (ยิม / อุปกรณ์)</option>
                  <option value="HOME">Home / Bodyweight</option>
                  <option value="CORE">Core (แกนกลาง / ท้อง)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ex-sets-select"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  จำนวนเซ็ต
                </label>
                <select
                  id="ex-sets-select"
                  value={setsInput}
                  onChange={(e) => setSetsInput(Number(e.target.value) || 3)}
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} เซ็ต
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="ex-target-input"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  ครั้ง / เวลาเป้าหมาย
                </label>
                <input
                  id="ex-target-input"
                  type="text"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="8-10 x 3 หรือ 30-45วิ"
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ex-latest-input"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  ล่าสุด (ถ้ามี)
                </label>
                <input
                  id="ex-latest-input"
                  type="text"
                  value={latestInput}
                  onChange={(e) => setLatestInput(e.target.value)}
                  placeholder="เช่น 25 kg x 10 หรือ BW x 15"
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ex-note-input"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                หมายเหตุ / โฟกัสท่า
              </label>
              <input
                id="ex-note-input"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="เช่น ดึงบีบสะบัก / พัก 90 วิ"
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-bg px-4 text-xs font-bold text-ink-secondary"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="tap-btn rounded-xl bg-court px-5 text-xs font-extrabold text-white hover:bg-court-hover"
              >
                {isSwapping ? "สลับเป็นท่านี้" : "บันทึกท่านี้"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function CatalogRow({
  item,
  isSwapping,
  highlighted = false,
  onSelect,
}: {
  item: CatalogExercise;
  isSwapping: boolean;
  highlighted?: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
        highlighted
          ? "border-court/40 bg-court-soft/25"
          : "border-paper-line bg-paper-bg"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="break-words text-sm font-extrabold leading-snug text-ink-primary">
          {item.name}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <CategoryBadge category={item.category} />
          <span className="rounded bg-court-soft px-1.5 py-0.5 text-[10px] font-extrabold text-court">
            {MUSCLE_LABELS[item.muscle]}
          </span>
          <span className="rounded bg-paper-subtle px-1.5 py-0.5 text-[10px] font-extrabold text-ink-secondary">
            {EQUIP_LABELS[item.equip]}
          </span>
        </div>
        {item.secondary && (
          <div className="mt-1 text-[11px] text-ink-secondary">
            กล้ามเนื้อรอง: {item.secondary}
          </div>
        )}
        {item.tip && (
          <div className="text-[11px] text-ink-muted">{item.tip}</div>
        )}
      </div>

      <button
        type="button"
        onClick={onSelect}
        className="tap-btn shrink-0 rounded-xl bg-court px-3.5 text-xs font-extrabold text-white hover:bg-court-hover"
      >
        {isSwapping ? "สลับ" : "+ เพิ่ม"}
      </button>
    </div>
  );
}
