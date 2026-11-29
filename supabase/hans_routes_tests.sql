-- Hans demo – routes (situation rules) and custom test scenarios for the Tuning tab.
-- Run once after hans_tuning.sql. RLS on, no public policies: only the server can read or write.

create table if not exists public.hans_routes (
  id          bigserial primary key,
  name        text not null,
  trigger     text not null,                         -- when this applies (customer situation)
  action      text not null check (action in ('instruct', 'handoff')),
  instruction text not null default '',              -- what Hans should do / say (instruct) or tell the customer (handoff)
  enabled     boolean not null default true,
  sort        integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  text
);

create table if not exists public.hans_test_scenarios (
  id          bigserial primary key,
  title       text not null,
  goal        text not null default '',
  steps       jsonb not null default '[]'::jsonb,    -- customer messages, in order
  checks      jsonb not null default '[]'::jsonb,    -- deterministic check specs (see lib/hans/autotest/custom.ts)
  enabled     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  text
);

alter table public.hans_routes         enable row level security;
alter table public.hans_test_scenarios enable row level security;
