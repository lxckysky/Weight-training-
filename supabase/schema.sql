-- Wat-Weight Supabase Schema
-- Execute this script in your Supabase Dashboard -> SQL Editor

create table if not exists public.wat_weight_rooms (
  room_hash text primary key,
  display_name text not null default '',
  pin_hash text null,
  payload_json jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.wat_weight_rooms
  add column if not exists display_name text not null default '';

create index if not exists idx_wat_weight_rooms_updated_at
  on public.wat_weight_rooms (updated_at desc);

-- Enable Row Level Security so public/anon clients cannot read payloads directly.
-- All sync traffic runs through Next.js API routes using SUPABASE_SERVICE_ROLE_KEY.
alter table public.wat_weight_rooms enable row level security;

drop policy if exists "Deny direct public access" on public.wat_weight_rooms;
create policy "Deny direct public access"
  on public.wat_weight_rooms
  for all
  to anon, authenticated
  using (false)
  with check (false);
