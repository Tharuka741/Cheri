-- Chèri Supabase migration — core schema.
-- See /Users/staff/.claude/plans/virtual-weaving-firefly.md for the approved
-- architecture this implements (§1 data model, §3 claim mechanism tables).

create type public.personality_id as enum (
  'sweetheart', 'companion', 'flirt', 'slow-burn', 'tsundere', 'brat'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'si')),
  age_confirmed_at timestamptz,
  -- Mirror of auth.users.email_confirmed_at. Informational only — never an
  -- access gate. See plan §2/§4.
  email_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.companions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  personality public.personality_id not null,
  backstory text check (backstory is null or char_length(backstory) <= 4000),
  avatar text not null,
  -- References an id in the static content/featured-companions/companions.json
  -- catalog, not a DB table — no FK by design (plan §1: static content stays
  -- static). Not a trust boundary, so this is an accepted gap.
  featured_companion_id text,
  memory jsonb,
  memory_digested_through uuid,
  last_proactive_at timestamptz,
  last_morning_greeting_date date,
  last_night_greeting_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Partial unique index (a plain table UNIQUE constraint can't carry a WHERE
-- clause) — dedupes a user's Featured Companion instances at the DB level,
-- not just in application code.
create unique index companions_user_featured_unique
  on public.companions (user_id, featured_companion_id)
  where featured_companion_id is not null;

create index companions_user_id_idx on public.companions (user_id);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- Denormalized owner (plan §1) — kept equal to the parent companion's
  -- owner; RLS's chained WITH CHECK (migration ...rls.sql) is what actually
  -- enforces that equality on write, not this column alone.
  user_id uuid not null references auth.users (id) on delete cascade,
  companion_id uuid not null references public.companions (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (companion_id)
);

create index conversations_user_id_idx on public.conversations (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  -- Denormalized owner, populated by a BEFORE INSERT trigger from the parent
  -- conversation (never client-trusted) and explicitly rewritten by the claim
  -- functions when a conversation's ownership changes (plan §1/§3 — a
  -- trigger that only fires on INSERT does nothing on a later UPDATE).
  user_id uuid not null,
  sender text not null check (sender in ('user', 'companion')),
  content text not null check (char_length(content) <= 4000),
  read_at timestamptz,
  group_id uuid,
  created_at timestamptz not null default now()
);

create index messages_conversation_id_created_at_idx
  on public.messages (conversation_id, created_at);
create index messages_user_id_idx on public.messages (user_id);
create index messages_unread_idx
  on public.messages (conversation_id)
  where sender = 'companion' and read_at is null;

-- Forward-reference FK: companions.memory_digested_through -> messages(id).
-- Added after both tables exist to avoid a circular create-order problem
-- (companions -> messages via this column, messages -> conversations ->
-- companions via the ownership chain).
alter table public.companions
  add constraint companions_memory_digested_through_fkey
  foreign key (memory_digested_through) references public.messages (id)
  on delete set null;

-- Claim mechanism support tables (plan §3). Both get RLS enabled with zero
-- client-facing policies in the RLS migration — every touch goes through a
-- SECURITY DEFINER function, never direct client access.

create table public.guest_claim_tickets (
  -- Keyed by the intended permanent destination account (plan §6's revised
  -- design) — redemption looks this up by auth.uid() after verifyOtp
  -- establishes the session, never by a client-supplied ticket id.
  permanent_user_id uuid primary key,
  anonymous_user_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz
);

create table public.login_claim_tokens (
  token uuid primary key default gen_random_uuid(),
  anonymous_user_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index login_claim_tokens_expires_at_idx
  on public.login_claim_tokens (expires_at);
