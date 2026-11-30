"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { WorkoutDay } from "@/types/workout";

interface DayBuilderModalProps {
  open: boolean;
  mode: "create" | "edit";
  currentDay: WorkoutDay | null;
  nextDayNumber: number;
  onClose: () => void;
  onSave: (payload: {
    mode: "create" | "edit";
    tabLabel: string;
    title: string;
    focus: string;
  }) => void;
}

export function DayBuilderModal({
  open,
  mode,
  currentDay,
  nextDayNumber,
  onClose,
  onSave,
}: DayBuilderModalProps) {
  const [tabLabel, setTabLabel] = useState("");
  const [title, setTitle] = useState("");
  const [focus, setFocus] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && currentDay) {
      setTabLabel(currentDay.tabLabel || "");
      setTitle(currentDay.title || "");
      setFocus(currentDay.focus || "");
    } else {
      setTabLabel(`Day ${nextDayNumber}`);
      setTitle(`Day ${nextDayNumber}`);
      setFocus("");
    }
  }, [open, mode, currentDay, nextDayNumber]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tabLabel.trim() || !title.trim()) return;
    onSave({
      mode,
      tabLabel: tabLabel.trim(),
      title: title.trim(),
      focus: focus.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-builder-heading"
    >
      <div className="safe-modal max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-paper-line bg-paper-card pt-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-paper-line pb-3">
          <div>
            <h3
              id="day-builder-heading"
              className="text-base font-extrabold text-ink-primary"
            >
              {mode === "edit"
                ? `แก้ไขวัน · ${currentDay?.tabLabel || ""}`
                : `สร้างวันใหม่ (Day ${nextDayNumber})`}
            </h3>
            <p className="text-xs text-ink-secondary">
              ตั้งชื่อแท็บ หัวข้อวัน และจุดโฟกัสของวันซ้อม
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-btn inline-flex w-11 items-center justify-center rounded-xl text-ink-secondary hover:bg-paper-subtle"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="day-label-input"
              className="mb-1 block text-xs font-bold text-ink-secondary"
            >
              ชื่อป้ายแท็บสั้นๆ *
            </label>
            <input
              id="day-label-input"
              type="text"
              required
              value={tabLabel}
              onChange={(e) => setTabLabel(e.target.value)}
              placeholder="เช่น Upper A หรือ Core & Plyo"
              className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="day-title-input"
              className="mb-1 block text-xs font-bold text-ink-secondary"
            >
              หัวข้อวันเต็ม *
            </label>
            <input
              id="day-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น Upper A (เน้นอก/หลัง) + Core"
              className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="day-focus-input"
              className="mb-1 block text-xs font-bold text-ink-secondary"
            >
              โฟกัสของวันนี้
            </label>
            <input
              id="day-focus-input"
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="เช่น เน้นดันหลัก + หลังกลาง + Core"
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
              บันทึกวัน
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
