export type ExerciseCategory = "GYM" | "HOME" | "CORE";

export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "core"
  | "plyo";

export type EquipmentType =
  | "barbell"
  | "dumbbell"
  | "machine"
  | "cable"
  | "bodyweight";

export interface CatalogExercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  muscle: MuscleGroup;
  equip: EquipmentType;
  secondary?: string;
  tip?: string;
  defaultSets: number;
  defaultReps: string;
  alternatives: string[];
}

export interface DayExercise {
  id: string;
  catalogId?: string;
  name: string;
  category: ExerciseCategory;
  target: string;
  setsCount: number;
  lastStat: string;
  weightVal: string;
  repsVal: string;
  note: string;
  completedSets: boolean[];
}

export interface WorkoutDay {
  id: string;
  code: string;
  tabLabel: string;
  title: string;
  focus: string;
  exercises: DayExercise[];
}

export interface ProgramTemplate {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  days: WorkoutDay[];
}

export interface HistoryItem {
  id: string;
  name: string;
  category?: ExerciseCategory;
  weight: number;
  reps: number;
  sets: number;
  setsTotal: number;
}

export interface WorkoutSessionLog {
  id: string;
  date: string;
  day: string;
  program: string;
  volume: number;
  note?: string;
  items: HistoryItem[];
}

export interface QuickWeightEntry {
  id: string;
  weight: number;
  note: string;
  date: string;
}

export interface UserProfile {
  displayName: string;
  heightCm: number | null;
  targetWeightKg: number | null;
  goalNote: string;
}

export interface SyncMeta {
  roomId?: string;
  roomKey: string;
  hasPin: boolean;
  sessionToken?: string;
  lastSyncedAt: string | null;
  lastModifiedAt: string;
}

export interface SavedProgram {
  id: string;
  name: string;
  subtitle: string;
  activeDayId: string;
  days: WorkoutDay[];
  updatedAt: string;
}

export interface WatWeightState {
  version: number;
  profile: UserProfile;
  programId: string;
  programName: string;
  programSubtitle: string;
  showProgramSetup: boolean;
  activeDayId: string;
  editRoutineMode: boolean;
  categoryFilter: "ALL" | ExerciseCategory;
  weightDrawerOpen: boolean;
  quickWeights: QuickWeightEntry[];
  days: WorkoutDay[];
  savedPrograms: SavedProgram[];
  history: WorkoutSessionLog[];
  syncMeta: SyncMeta;
}
