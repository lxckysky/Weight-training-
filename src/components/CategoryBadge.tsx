import { Dumbbell, Home, Shield } from "lucide-react";
import type { ExerciseCategory } from "@/types/workout";

const CATEGORY_STYLES: Record<
  ExerciseCategory,
  { label: string; classes: string; Icon: typeof Dumbbell }
> = {
  GYM: {
    label: "GYM",
    classes: "border-gymtag-border bg-gymtag-bg text-gymtag-text",
    Icon: Dumbbell,
  },
  HOME: {
    label: "HOME",
    classes: "border-hometag-border bg-hometag-bg text-hometag-text",
    Icon: Home,
  },
  CORE: {
    label: "CORE",
    classes: "border-coretag-border bg-coretag-bg text-coretag-text",
    Icon: Shield,
  },
};

export function CategoryBadge({ category }: { category: ExerciseCategory }) {
  const cfg = CATEGORY_STYLES[category] || CATEGORY_STYLES.GYM;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide ${cfg.classes}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
