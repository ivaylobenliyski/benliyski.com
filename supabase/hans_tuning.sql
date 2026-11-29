-- Hans demo – Tuning tab (flags, live settings + history, test runs). Run once in the Supabase SQL editor,
-- after hans_demo.sql. RLS on, no public policies: only the server (service-role key) can read or write.

create table if not exists public.hans_flags (
  id          bigserial primary key,
  chat_id     text references public.hans_chats(id) on delete cascade,
  turn        integer,                                   -- customer turn the flag is about (optional)
  note        text not null,
  status      text not null default 'open' check (status in ('open', 'fixed', 'wontfix')),
  resolution  text,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.hans_settings (
  id                 integer primary key default 1 check (id = 1),   -- one row
  effort             text not null default 'low' check (effort in ('low', 'medium', 'high')),
  extra_instructions text not null default '',
  opening            text,                                          -- null = default opening message
  updated_at         timestamptz not null default now(),
  updated_by         text
);
insert into public.hans_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.hans_settings_history (
  id          bigserial primary key,
  changed_at  timestamptz not null default now(),
  changed_by  text,
  field       text not null,
  old_value   text,
  new_value   text,
  note        text
);

create table if not exists public.hans_test_runs (
  id          bigserial primary key,
  created_at  timestamptz not null default now(),
  run_by      text,
  settings    jsonb not null default '{}'::jsonb,   -- settings the run used
  summary     jsonb not null default '{}'::jsonb,   -- passed / failed / cost
  results     jsonb not null default '[]'::jsonb    -- per test: checks, transcript, cost
);

create index if not exists hans_flags_status_idx on public.hans_flags (status, created_at desc);
create index if not exists hans_test_runs_created_idx on public.hans_test_runs (created_at desc);

alter table public.hans_flags            enable row level security;
alter table public.hans_settings         enable row level security;
alter table public.hans_settings_history enable row level security;
alter table public.hans_test_runs        enable row level security;
