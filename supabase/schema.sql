-- Wat-Weight Full User Account Relational Schema (Supabase)
-- Execute this script in Supabase Dashboard -> SQL Editor

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  height_cm numeric null,
  target_weight_kg numeric null,
  goal_note text not null default 'บันทึกน้ำหนัก ซ้อมสม่ำเสมอ โฟกัสฟอร์มและพัฒนาการ',
  active_program_id text null,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can manage own profile" on public.profiles;
create policy "Users can manage own profile"
  on public.profiles
  for all
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. User Programs (Each user can keep multiple customized/saved programs)
create table if not exists public.user_programs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  subtitle text not null default '',
  days_json jsonb not null default '[]'::jsonb,
  active_day_id text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_user_programs_user_updated
  on public.user_programs (user_id, updated_at desc);

alter table public.user_programs enable row level security;

drop policy if exists "Users can manage own programs" on public.user_programs;
create policy "Users can manage own programs"
  on public.user_programs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Workout Logs (Each finished session is its own row)
create table if not exists public.workout_logs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  day_title text not null,
  program_name text not null default 'Wat-Weight',
  volume numeric not null default 0,
  items_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_workout_logs_user_date
  on public.workout_logs (user_id, logged_at desc);

alter table public.workout_logs enable row level security;

drop policy if exists "Users can manage own workout logs" on public.workout_logs;
create policy "Users can manage own workout logs"
  on public.workout_logs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Body Weights (Each weight check-in is its own row)
create table if not exists public.body_weights (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  weight_kg numeric not null,
  note text not null default '',
  logged_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_body_weights_user_date
  on public.body_weights (user_id, logged_at desc);

alter table public.body_weights enable row level security;

drop policy if exists "Users can manage own body weights" on public.body_weights;
create policy "Users can manage own body weights"
  on public.body_weights
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
