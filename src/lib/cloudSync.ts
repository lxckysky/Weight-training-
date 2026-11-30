import type { SupabaseClient } from "@supabase/supabase-js";
import {
  sanitizeDays,
  sanitizeHistory,
  sanitizeQuickWeights,
} from "@/lib/storage";
import type {
  QuickWeightEntry,
  SavedProgram,
  UserProfile,
  WatWeightState,
  WorkoutSessionLog,
} from "@/types/workout";

export async function upsertProfileCloud(
  supabase: SupabaseClient,
  userId: string,
  profile: UserProfile,
  activeProgramId: string
): Promise<void> {
  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
      display_name: profile.displayName,
      height_cm: profile.heightCm,
      target_weight_kg: profile.targetWeightKg,
      goal_note: profile.goalNote,
      active_program_id: activeProgramId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

export async function upsertProgramCloud(
  supabase: SupabaseClient,
  userId: string,
  program: SavedProgram
): Promise<void> {
  const { error } = await supabase.from("user_programs").upsert(
    {
      id: program.id,
      user_id: userId,
      name: program.name,
      subtitle: program.subtitle,
      days_json: program.days,
      active_day_id: program.activeDayId,
      updated_at: program.updatedAt || new Date().toISOString(),
    },
    { onConflict: "user_id,id" }
  );
  if (error) throw error;
}

export async function deleteProgramCloud(
  supabase: SupabaseClient,
  userId: string,
  programId: string
): Promise<void> {
  const { error } = await supabase
    .from("user_programs")
    .delete()
    .eq("user_id", userId)
    .eq("id", programId);
  if (error) throw error;
}

export async function upsertWorkoutLogCloud(
  supabase: SupabaseClient,
  userId: string,
  log: WorkoutSessionLog
): Promise<void> {
  const { error } = await supabase.from("workout_logs").upsert(
    {
      id: log.id,
      user_id: userId,
      logged_at: log.date,
      day_title: log.day,
      program_name: log.program,
      volume: log.volume,
      items_json: log.items,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,id" }
  );
  if (error) throw error;
}

export async function deleteWorkoutLogCloud(
  supabase: SupabaseClient,
  userId: string,
  logId: string
): Promise<void> {
  const { error } = await supabase
    .from("workout_logs")
    .delete()
    .eq("user_id", userId)
    .eq("id", logId);
  if (error) throw error;
}

export async function upsertBodyWeightCloud(
  supabase: SupabaseClient,
  userId: string,
  entry: QuickWeightEntry
): Promise<void> {
  const { error } = await supabase.from("body_weights").upsert(
    {
      id: entry.id,
      user_id: userId,
      weight_kg: entry.weight,
      note: entry.note,
      logged_at: entry.date,
    },
    { onConflict: "user_id,id" }
  );
  if (error) throw error;
}

export async function deleteBodyWeightCloud(
  supabase: SupabaseClient,
  userId: string,
  entryId: string
): Promise<void> {
  const { error } = await supabase
    .from("body_weights")
    .delete()
    .eq("user_id", userId)
    .eq("id", entryId);
  if (error) throw error;
}

export async function syncLocalToEmptyCloud(
  supabase: SupabaseClient,
  userId: string,
  localState: WatWeightState
): Promise<void> {
  await upsertProfileCloud(
    supabase,
    userId,
    localState.profile,
    localState.programId
  );

  if (localState.savedPrograms.length > 0) {
    const rows = localState.savedPrograms.map((p) => ({
      id: p.id,
      user_id: userId,
      name: p.name,
      subtitle: p.subtitle,
      days_json: p.days,
      active_day_id: p.activeDayId,
      updated_at: p.updatedAt || new Date().toISOString(),
    }));
    const { error } = await supabase
      .from("user_programs")
      .upsert(rows, { onConflict: "user_id,id" });
    if (error) throw error;
  }

  if (localState.history.length > 0) {
    const logRows = localState.history.map((log) => ({
      id: log.id,
      user_id: userId,
      logged_at: log.date,
      day_title: log.day,
      program_name: log.program,
      volume: log.volume,
      items_json: log.items,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase
      .from("workout_logs")
      .upsert(logRows, { onConflict: "user_id,id" });
    if (error) throw error;
  }

  if (localState.quickWeights.length > 0) {
    const bwRows = localState.quickWeights.map((w) => ({
      id: w.id,
      user_id: userId,
      weight_kg: w.weight,
      note: w.note,
      logged_at: w.date,
    }));
    const { error } = await supabase
      .from("body_weights")
      .upsert(bwRows, { onConflict: "user_id,id" });
    if (error) throw error;
  }
}

export async function pullFullAccountFromCloud(
  supabase: SupabaseClient,
  userId: string,
  localFallback: WatWeightState
): Promise<WatWeightState> {
  const [profRes, progRes, logRes, bwRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("user_programs")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("workout_logs")
      .select("*")
      .eq("user_id", userId)
      .order("logged_at", { ascending: true }),
    supabase
      .from("body_weights")
      .select("*")
      .eq("user_id", userId)
      .order("logged_at", { ascending: false }),
  ]);

  if (profRes.error) throw profRes.error;
  if (progRes.error) throw progRes.error;
  if (logRes.error) throw logRes.error;
  if (bwRes.error) throw bwRes.error;

  const cloudPrograms = progRes.data || [];
  const cloudLogs = logRes.data || [];
  const cloudBws = bwRes.data || [];

  // If brand-new account on cloud has no programs/logs yet, seed it with local data
  if (
    !profRes.data &&
    cloudPrograms.length === 0 &&
    cloudLogs.length === 0 &&
    cloudBws.length === 0
  ) {
    await syncLocalToEmptyCloud(supabase, userId, localFallback);
    return {
      ...localFallback,
      syncMeta: {
        ...localFallback.syncMeta,
        lastSyncedAt: new Date().toISOString(),
      },
    };
  }

  const profile: UserProfile = profRes.data
    ? {
        displayName: String(profRes.data.display_name || ""),
        heightCm:
          profRes.data.height_cm !== null &&
          Number(profRes.data.height_cm) > 0
            ? Number(profRes.data.height_cm)
            : null,
        targetWeightKg:
          profRes.data.target_weight_kg !== null &&
          Number(profRes.data.target_weight_kg) > 0
            ? Number(profRes.data.target_weight_kg)
            : null,
        goalNote: String(
          profRes.data.goal_note || localFallback.profile.goalNote
        ),
      }
    : localFallback.profile;

  const savedPrograms: SavedProgram[] =
    cloudPrograms.length > 0
      ? cloudPrograms.map((row) => {
          const days = sanitizeDays(row.days_json, localFallback.days);
          const activeDayId =
            typeof row.active_day_id === "string" &&
            days.some((d) => d.id === row.active_day_id)
              ? row.active_day_id
              : days[0]?.id || "";
          return {
            id: String(row.id),
            name: String(row.name || "Program"),
            subtitle: String(row.subtitle || ""),
            activeDayId,
            days,
            updatedAt: String(row.updated_at || new Date().toISOString()),
          };
        })
      : localFallback.savedPrograms;

  const preferredId = profRes.data?.active_program_id
    ? String(profRes.data.active_program_id)
    : savedPrograms[0]?.id;

  const activeProgram =
    savedPrograms.find((p) => p.id === preferredId) || savedPrograms[0];

  const history = sanitizeHistory(
    cloudLogs.map((row) => ({
      id: row.id,
      date: row.logged_at,
      day: row.day_title,
      program: row.program_name,
      volume: Number(row.volume) || 0,
      items: row.items_json,
    }))
  );

  const quickWeights = sanitizeQuickWeights(
    cloudBws.map((row) => ({
      id: row.id,
      weight: Number(row.weight_kg),
      note: row.note || "",
      date: row.logged_at,
    }))
  );

  const nowIso = new Date().toISOString();

  return {
    ...localFallback,
    profile,
    programId: activeProgram.id,
    programName: activeProgram.name,
    programSubtitle: activeProgram.subtitle,
    activeDayId: activeProgram.activeDayId || activeProgram.days[0]?.id || "",
    days: activeProgram.days,
    savedPrograms,
    history,
    quickWeights,
    syncMeta: {
      ...localFallback.syncMeta,
      lastSyncedAt: nowIso,
      lastModifiedAt: nowIso,
    },
  };
}
