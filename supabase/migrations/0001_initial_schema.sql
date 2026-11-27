-- Mudra Initial Schema & Row Level Security
-- Safe to run on any Supabase Postgres project. Mudra works locally via Dexie + BroadcastChannel if unconfigured.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  preferred_input_lang text not null default 'en-IN',
  preferred_tts_lang text not null default 'hi-IN',
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_id uuid references auth.users(id) on delete set null,
  active_pack text not null default 'healthcare',
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  speaker text not null check (speaker in ('hearing', 'deaf')),
  raw_text text not null,
  normalized_text text not null,
  gloss_tokens text[] not null default '{}',
  language text not null,
  confidence real not null default 1.0,
  created_at timestamptz not null default now()
);

create table if not exists public.custom_signs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  pack_id text not null default 'isl',
  label text not null,
  gloss text not null,
  templates jsonb not null,
  upvotes integer not null default 0,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  original text not null,
  output text not null,
  language text not null,
  confidence real not null,
  corrected_value text not null,
  consent_to_share boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  language text,
  gloss text,
  confidence real,
  was_corrected boolean not null default false,
  is_offline boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.messages enable row level security;
alter table public.custom_signs enable row level security;
alter table public.reports enable row level security;
alter table public.analytics_events enable row level security;

-- Profiles: users read and update only their own row
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_upsert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Rooms: active rooms readable by room joiners; hosts manage own rooms
create policy "rooms_select_active" on public.rooms
  for select using (status = 'active' or auth.uid() = host_id);
create policy "rooms_insert_host" on public.rooms
  for insert with check (auth.uid() = host_id or host_id is null);
create policy "rooms_update_host" on public.rooms
  for update using (auth.uid() = host_id);

-- Messages: room members (active room) can read & insert
create policy "messages_select_room" on public.messages
  for select using (
    exists (
      select 1 from public.rooms r
      where r.id = room_id and r.status = 'active'
    )
  );
create policy "messages_insert_room" on public.messages
  for insert with check (
    exists (
      select 1 from public.rooms r
      where r.id = room_id and r.status = 'active'
    )
  );

-- Custom signs: owners read/write own signs; approved community signs readable by all
create policy "custom_signs_select" on public.custom_signs
  for select using (approved = true or auth.uid() = owner_id);
create policy "custom_signs_insert_own" on public.custom_signs
  for insert with check (auth.uid() = owner_id or owner_id is null);
create policy "custom_signs_update_own" on public.custom_signs
  for update using (auth.uid() = owner_id);

-- Reports: users read/insert own rows
create policy "reports_select_own" on public.reports
  for select using (auth.uid() = user_id);
create policy "reports_insert_own" on public.reports
  for insert with check (auth.uid() = user_id or user_id is null);

-- Analytics: write-only for clients (no raw client SELECT)
create policy "analytics_insert_only" on public.analytics_events
  for insert with check (true);
