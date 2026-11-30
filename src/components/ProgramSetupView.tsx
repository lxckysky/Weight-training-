"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileUp,
  FolderHeart,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { AppFooter } from "@/components/AppFooter";
import { PROGRAM_TEMPLATES } from "@/data/programs";
import { AI_JSON_EXAMPLE, AI_PROMPT_TEMPLATE } from "@/lib/workoutHelpers";
import type { ProgramTemplate, SavedProgram } from "@/types/workout";

interface ProgramSetupViewProps {
  currentProgramId: string;
  savedPrograms: SavedProgram[];
  onSelectSavedProgram: (program: SavedProgram) => void;
  onDeleteSavedProgram: (programId: string) => void;
  onSelectTemplate: (template: ProgramTemplate) => void;
  onCreateCustomProgram: (payload: {
    name: string;
    subtitle: string;
    dayCount: number;
  }) => void;
  onImportJsonText: (rawText: string) => void;
  onToast: (msg: string) => void;
}

export function ProgramSetupView({
  currentProgramId,
  savedPrograms,
  onSelectSavedProgram,
  onDeleteSavedProgram,
  onSelectTemplate,
  onCreateCustomProgram,
  onImportJsonText,
  onToast,
}: ProgramSetupViewProps) {
  const [customName, setCustomName] = useState("");
  const [customSubtitle, setCustomSubtitle] = useState("");
  const [customDays, setCustomDays] = useState(4);

  const [showAiGuide, setShowAiGuide] = useState(false);
  const [jsonInput, setJsonInput] = useState("");
  const [copiedType, setCopiedType] = useState<"prompt" | "schema" | null>(
    null
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      onToast("กรุณาตั้งชื่อโปรแกรมก่อนครับ");
      return;
    }
    onCreateCustomProgram({
      name: customName.trim(),
      subtitle: customSubtitle.trim() || "ตารางซ้อมที่ออกแบบเอง",
      dayCount: customDays,
    });
    setCustomName("");
    setCustomSubtitle("");
  };

  const handleCopy = async (text: string, type: "prompt" | "schema") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      onToast(
        type === "prompt"
          ? "ก๊อป Prompt Template สำหรับ AI แล้ว"
          : "ก๊อปตัวอย่าง JSON แล้ว"
      );
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      onToast("ก๊อปลงคลิปบอร์ดไม่สำเร็จ");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || "");
      onImportJsonText(content);
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  return (
    <section className="safe-main mx-auto max-w-2xl space-y-4 pt-4">
      {/* My Saved Programs */}
      {savedPrograms.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
              <FolderHeart className="h-3.5 w-3.5 text-court" />
              <span>โปรแกรมของฉัน ({savedPrograms.length})</span>
            </h3>
            <span className="text-[11px] font-bold text-ink-muted">
              สลับใช้ได้โดยไม่ทับตารางเดิม
            </span>
          </div>

          <div className="space-y-2">
            {savedPrograms.map((prog) => {
              const isCurrent = prog.id === currentProgramId;
              const totalEx = prog.days.reduce(
                (acc, d) => acc + d.exercises.length,
                0
              );
              return (
                <div
                  key={prog.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 shadow-[0_1px_2px_rgba(22,22,21,0.04)] ${
                    isCurrent
                      ? "border-court bg-court-soft/30"
                      : "border-paper-line bg-paper-card"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-ink-primary">
                        {prog.name}
                      </span>
                      <span className="rounded-md bg-paper-subtle px-2 py-0.5 text-[11px] font-bold text-ink-secondary tabular-nums">
                        {prog.days.length} วัน · {totalEx} ท่า
                      </span>
                      {isCurrent && (
                        <span className="rounded-md bg-court px-2 py-0.5 text-[10px] font-extrabold text-white">
                          กำลังใช้อยู่
                        </span>
                      )}
                    </div>
                    {prog.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-ink-secondary">
                        {prog.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => onSelectSavedProgram(prog)}
                        className="tap-btn rounded-xl bg-ink-primary px-3.5 text-xs font-extrabold text-paper-card hover:bg-court"
                      >
                        เปิดใช้
                      </button>
                    )}
                    {savedPrograms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `ต้องการลบโปรแกรม "${prog.name}" ออกจากรายการของฉันใช่ไหม?`
                            )
                          ) {
                            onDeleteSavedProgram(prog.id);
                          }
                        }}
                        className="tap-btn inline-flex w-10 items-center justify-center rounded-xl border border-paper-lineStrong bg-paper-bg text-ink-secondary hover:border-red-300 hover:text-red-700"
                        aria-label={`ลบโปรแกรม ${prog.name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Custom Program */}
      <div className="rounded-2xl border border-paper-line bg-paper-card p-4 shadow-[0_1px_2px_rgba(22,22,21,0.04)]">
        <div>
          <span className="rounded-md bg-court-soft px-2 py-0.5 text-[11px] font-extrabold text-court">
            CUSTOM BUILDER
          </span>
          <h2 className="mt-1.5 text-base font-extrabold tracking-tight text-ink-primary">
            สร้างตารางโปรแกรมใหม่ของตัวเอง
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            ระบบจะบันทึกเก็บไว้ใน &ldquo;โปรแกรมของฉัน&rdquo; และซิงก์เข้าบัญชีให้อัตโนมัติ
          </p>
        </div>

        <form onSubmit={handleCreateSubmit} className="mt-3.5 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="custom-prog-name"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                ชื่อโปรแกรม *
              </label>
              <input
                id="custom-prog-name"
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="เช่น ตารางบาสของฉัน หรือ Upper/Lower"
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="custom-prog-days"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                จำนวนวันต่อรอบ
              </label>
              <select
                id="custom-prog-days"
                value={customDays}
                onChange={(e) => setCustomDays(Number(e.target.value) || 4)}
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} วัน
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-prog-sub"
              className="mb-1 block text-xs font-bold text-ink-secondary"
            >
              คำอธิบายสั้นๆ (ถ้ามี)
            </label>
            <input
              id="custom-prog-sub"
              type="text"
              value={customSubtitle}
              onChange={(e) => setCustomSubtitle(e.target.value)}
              placeholder="เช่น เล่นยิม 3 วัน + บ้าน 1 วัน เน้นหลังและ Core"
              className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="tap-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>สร้างโปรแกรมใหม่และไปจัดท่าทีละวัน</span>
          </button>
        </form>
      </div>

      {/* Recommended Programs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
            เทมเพลตโปรแกรมแนะนำ ({PROGRAM_TEMPLATES.length})
          </h3>
          <span className="text-[11px] font-bold text-ink-muted">
            โหลดเพิ่มเข้าโปรแกรมของฉันได้
          </span>
        </div>

        <div className="space-y-2.5">
          {PROGRAM_TEMPLATES.map((tpl) => {
            const isCurrent = currentProgramId === tpl.id;
            const totalEx = tpl.days.reduce(
              (acc, d) => acc + d.exercises.length,
              0
            );
            const hasGym = tpl.days.some((d) =>
              d.exercises.some((e) => e.category === "GYM")
            );
            const hasHome = tpl.days.some((d) =>
              d.exercises.some((e) => e.category === "HOME")
            );
            const hasCore = tpl.days.some((d) =>
              d.exercises.some((e) => e.category === "CORE")
            );

            return (
              <div
                key={tpl.id}
                className={`rounded-2xl border p-4 shadow-[0_1px_2px_rgba(22,22,21,0.04)] ${
                  isCurrent
                    ? "border-court bg-court-soft/30"
                    : "border-paper-line bg-paper-card"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold text-ink-primary">
                        {tpl.name}
                      </span>
                      <span className="rounded-md bg-paper-subtle px-2 py-0.5 text-[11px] font-bold text-ink-secondary tabular-nums">
                        {tpl.days.length} วัน · {totalEx} ท่า
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                          tpl.id === "home_bodyweight_3day"
                            ? "border border-hometag-border bg-hometag-bg text-hometag-text"
                            : tpl.id === "jaokun_program"
                              ? "bg-ink-primary text-paper-card"
                              : "bg-paper-subtle text-ink-secondary"
                        }`}
                      >
                        {tpl.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {tpl.subtitle}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {hasGym && (
                        <span className="rounded border border-gymtag-border bg-gymtag-bg px-1.5 py-0.5 text-[10px] font-bold text-gymtag-text">
                          GYM
                        </span>
                      )}
                      {hasHome && (
                        <span className="rounded border border-hometag-border bg-hometag-bg px-1.5 py-0.5 text-[10px] font-bold text-hometag-text">
                          HOME / BW
                        </span>
                      )}
                      {hasCore && (
                        <span className="rounded border border-coretag-border bg-coretag-bg px-1.5 py-0.5 text-[10px] font-bold text-coretag-text">
                          CORE
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="tap-btn shrink-0 rounded-xl bg-ink-primary px-4 text-xs font-extrabold text-paper-card hover:bg-court"
                  >
                    เลือกใช้
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI + JSON Program Guide & Importer */}
      <div className="rounded-2xl border border-paper-line bg-paper-card p-4 shadow-[0_1px_2px_rgba(22,22,21,0.04)]">
        <button
          type="button"
          onClick={() => setShowAiGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
          aria-expanded={showAiGuide}
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-court-soft text-court">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-extrabold text-ink-primary">
                ให้ AI เจนตาราง + นำเข้าผ่าน JSON
              </div>
              <div className="text-xs text-ink-secondary">
                มีคู่มือรูปแบบ JSON และ Prompt Template ให้ก๊อปไปใช้กับ ChatGPT /
                Gemini / Claude
              </div>
            </div>
          </div>
          {showAiGuide ? (
            <ChevronUp
              className="h-5 w-5 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="h-5 w-5 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
          )}
        </button>

        {showAiGuide && (
          <div className="mt-4 space-y-3 border-t border-paper-line pt-3.5">
            <div className="space-y-1.5 rounded-xl border border-paper-line bg-paper-bg p-3 text-xs text-ink-secondary">
              <p className="font-extrabold text-ink-primary">
                ขั้นตอนสร้างตารางด้วย AI (ไม่ถึง 1 นาที):
              </p>
              <ol className="list-decimal space-y-1 pl-4">
                <li>กดปุ่ม &ldquo;ก๊อป Prompt Template&rdquo; ด้านล่าง</li>
                <li>
                  นำไปวางใน ChatGPT / Gemini / Claude แล้วแก้เป้าหมาย อุปกรณ์
                  และจำนวนวันของคุณ
                </li>
                <li>นำโค้ด JSON ที่ AI ตอบกลับมา วางในช่องด้านล่างแล้วกดนำเข้า</li>
              </ol>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleCopy(AI_PROMPT_TEMPLATE, "prompt")}
                className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink-primary px-3 text-xs font-extrabold text-paper-card hover:bg-court"
              >
                {copiedType === "prompt" ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>ก๊อป Prompt Template สำหรับ AI</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy(AI_JSON_EXAMPLE, "schema")}
                className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court"
              >
                {copiedType === "schema" ? (
                  <Check className="h-4 w-4 text-court" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>ก๊อปตัวอย่างโครงสร้าง JSON</span>
              </button>
            </div>

            <details className="rounded-xl border border-paper-line bg-paper-bg p-3">
              <summary className="cursor-pointer text-xs font-extrabold text-ink-primary">
                ดูตัวอย่างรูปแบบ JSON มาตรฐานของ Wat-Weight
              </summary>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-ink-primary p-3 font-mono text-[11px] leading-relaxed text-paper-card">
                {AI_JSON_EXAMPLE}
              </pre>
            </details>

            <div className="space-y-2">
              <label
                htmlFor="setup-json-import"
                className="block text-xs font-extrabold text-ink-primary"
              >
                วางโค้ด JSON ที่ได้จาก AI หรือเลือกไฟล์ .json
              </label>
              <textarea
                id="setup-json-import"
                rows={4}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{"programName": "...", "days": [...]}'
                className="w-full rounded-xl border border-paper-lineStrong bg-paper-bg p-2.5 font-mono text-xs text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!jsonInput.trim()) {
                      onToast("กรุณาวางโค้ด JSON ก่อนนำเข้า");
                      return;
                    }
                    onImportJsonText(jsonInput);
                    setJsonInput("");
                  }}
                  className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>นำเข้าโปรแกรมจาก JSON</span>
                </button>
                <label className="tap-btn inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>อัปโหลดไฟล์ .json</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      <AppFooter />
    </section>
  );
}
