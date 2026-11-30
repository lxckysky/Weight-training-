"use client";

import { formatSecondsClock } from "@/lib/workoutHelpers";

interface RestTimerBarProps {
  visible: boolean;
  duration: number;
  remaining: number;
  active: boolean;
  onSelectDuration: (sec: number) => void;
  onToggleCountdown: () => void;
  onReset: () => void;
  onHide: () => void;
}

const PRESET_SECONDS = [60, 90, 120];

export function RestTimerBar({
  visible,
  duration,
  remaining,
  active,
  onSelectDuration,
  onToggleCountdown,
  onReset,
  onHide,
}: RestTimerBarProps) {
  if (!visible) return null;

  return (
    <div className="timer-above-nav fixed inset-x-0 z-30 border-t border-paper-lineStrong bg-paper-card/95 py-2 shadow-[0_-4px_16px_rgba(22,22,21,0.08)] backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-xl font-extrabold text-ink-primary tabular-nums">
            {formatSecondsClock(remaining)}
          </span>
          <div className="flex items-center gap-1">
            {PRESET_SECONDS.map((sec) => {
              const selected = duration === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onSelectDuration(sec)}
                  className={`min-h-[34px] rounded-lg border px-2 py-1 text-[11px] tabular-nums transition ${
                    selected
                      ? "border-court bg-court-soft font-extrabold text-court"
                      : "border-paper-line bg-paper-bg font-bold text-ink-secondary hover:border-court"
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
            <input
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              placeholder="วิ"
              aria-label="กำหนดเวลาพักเองเป็นวินาที"
              onChange={(e) => {
                const n = parseInt(e.target.value, 10);
                if (!Number.isNaN(n) && n >= 5 && n <= 600) {
                  onSelectDuration(n);
                }
              }}
              className="h-[34px] w-14 rounded-lg border border-paper-lineStrong bg-paper-bg px-1.5 text-center text-xs font-extrabold text-ink-primary tabular-nums focus:border-court focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCountdown}
            className="tap-btn rounded-xl bg-court px-3.5 text-xs font-extrabold text-white hover:bg-court-hover"
          >
            {active ? "หยุด" : "เริ่ม"}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="tap-btn rounded-xl border border-paper-lineStrong bg-paper-bg px-2.5 text-xs font-bold text-ink-secondary hover:text-ink-primary"
          >
            รีเซ็ต
          </button>
          <button
            type="button"
            onClick={onHide}
            className="tap-btn rounded-xl px-2 text-xs font-bold text-ink-muted hover:text-ink-primary"
            aria-label="ซ่อนแถบจับเวลา"
          >
            ซ่อน
          </button>
        </div>
      </div>
    </div>
  );
}
