-- Chèri Coins, part 1 of 2: additive only. Safe to apply while the
-- currently deployed code is still live: nothing here changes how existing
-- tables behave. Part 2 (…100100_coins_enforce.sql) switches on charging and
-- tightens `messages`, and must only be applied AFTER the code that uses the
-- functions below is deployed. Design: PROGRESS.md §53.

-- ---------------------------------------------------------------------
-- coin_lots: Coins held as separate batches. Free/bonus batches are spent
-- before purchased ones; purchased batches never expire. Keeping each pack
-- as its own batch is what makes the Refund Policy's 14-day "pack still
-- unused" rule checkable.
-- ---------------------------------------------------------------------
create table public.coin_lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null
    check (source in ('signup_bonus', 'tester_grant', 'admin_grant', 'purchase', 'purchase_bonus')),
  is_bonus boolean not null,
  amount integer not null check (amount > 0),
  remaining integer not null check (remaining >= 0 and remaining <= amount),
  -- The payment order a purchased batch came from (Step 3). No FK yet: the
  -- payment_orders table doesn't exist until then.
  order_id uuid,
  note text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index coin_lots_user_spendable_idx
  on public.coin_lots (user_id, is_bonus desc, created_at)
  where remaining > 0;
create unique index coin_lots_one_signup_bonus
  on public.coin_lots (user_id) where source = 'signup_bonus';
create unique index coin_lots_one_tester_grant
  on public.coin_lots (user_id) where source = 'tester_grant';

-- ---------------------------------------------------------------------
-- coin_ledger: append-only record of every change. Never updated or
-- deleted by the app (rows go only when the account itself is deleted).
-- ---------------------------------------------------------------------
create table public.coin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null
    check (reason in ('signup_bonus', 'tester_grant', 'admin_grant', 'admin_adjust',
                      'purchase', 'message', 'message_refund')),
  lot_id uuid references public.coin_lots (id) on delete set null,
  message_id uuid references public.messages (id) on delete set null,
  order_id uuid,
  note text,
  created_at timestamptz not null default now()
);

create index coin_ledger_user_created_idx on public.coin_ledger (user_id, created_at desc);
-- One charge and at most one refund per message: what makes refunds
-- idempotent.
create unique index coin_ledger_one_charge_per_message
  on public.coin_ledger (message_id) where reason = 'message';
create unique index coin_ledger_one_refund_per_message
  on public.coin_ledger (message_id) where reason = 'message_refund';

-- ---------------------------------------------------------------------
-- messages.answered_at: set by the server when a reply answers this user
-- message. /api/chat only replies while at least one user message is
-- unanswered, so deleting a companion reply and asking again doesn't give
-- a free re-roll.
-- ---------------------------------------------------------------------
alter table public.messages add column answered_at timestamptz;

-- Existing history: a user message followed by any companion message counts
-- as answered.
update public.messages m
set answered_at = now()
where m.sender = 'user'
  and exists (
    select 1 from public.messages c
    where c.conversation_id = m.conversation_id
      and c.sender = 'companion'
      and c.created_at > m.created_at
  );

-- ---------------------------------------------------------------------
-- RLS + grants: users can READ their own Coins and history, nothing else.
-- Every change goes through the SECURITY DEFINER functions below.
-- ---------------------------------------------------------------------
alter table public.coin_lots enable row level security;
alter table public.coin_ledger enable row level security;

create policy coin_lots_select_own on public.coin_lots
  for select using ((select auth.uid()) = user_id);
create policy coin_ledger_select_own on public.coin_ledger
  for select using ((select auth.uid()) = user_id);

revoke all on public.coin_lots from anon, authenticated, public;
revoke all on public.coin_ledger from anon, authenticated, public;
grant select on public.coin_lots to authenticated;
grant select on public.coin_ledger to authenticated;

-- ---------------------------------------------------------------------
-- Internal helpers (no client or service_role grant).
-- ---------------------------------------------------------------------

-- Serialises every balance change for one user, so two messages sent at the
-- same moment can't both spend the last Coin.
create or replace function public._lock_coin_owner(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('coins:' || p_user_id::text, 0));
$$;

-- Takes p_amount Coins, oldest free batch first, then oldest purchased.
-- Writes one ledger row per batch touched. Raises insufficient_coins (and
-- changes nothing, since the caller's statement rolls back) if the balance
-- is too low.
create or replace function public._spend_coins(
  p_user_id uuid,
  p_amount integer,
  p_reason text,
  p_message_id uuid,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_left integer := p_amount;
  v_lot record;
  v_take integer;
begin
  perform public._lock_coin_owner(p_user_id);

  for v_lot in
    select id, remaining
    from public.coin_lots
    where user_id = p_user_id
      and remaining > 0
      and (expires_at is null or expires_at > now())
    order by is_bonus desc, created_at, id
  loop
    exit when v_left = 0;
    v_take := least(v_left, v_lot.remaining);
    update public.coin_lots set remaining = remaining - v_take where id = v_lot.id;
    insert into public.coin_ledger (user_id, delta, reason, lot_id, message_id, note)
    values (p_user_id, -v_take, p_reason, v_lot.id, p_message_id, p_note);
    v_left := v_left - v_take;
  end loop;

  if v_left > 0 then
    raise exception 'insufficient_coins' using errcode = 'P0001', hint = 'insufficient_coins';
  end if;
end;
$$;

-- Adds a new batch and its ledger row. Returns the batch id.
create or replace function public._grant_coins(
  p_user_id uuid,
  p_amount integer,
  p_source text,
  p_is_bonus boolean,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lot uuid;
begin
  perform public._lock_coin_owner(p_user_id);
  insert into public.coin_lots (user_id, source, is_bonus, amount, remaining, note)
  values (p_user_id, p_source, p_is_bonus, p_amount, p_amount, p_note)
  returning id into v_lot;
  insert into public.coin_ledger (user_id, delta, reason, lot_id, note)
  values (p_user_id, p_amount, p_source, v_lot, p_note);
  return v_lot;
end;
$$;

revoke all on function public._lock_coin_owner(uuid) from public, anon, authenticated, service_role;
revoke all on function public._spend_coins(uuid, integer, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public._grant_coins(uuid, integer, text, boolean, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Sign-up bonus: 25 Coins once an account is permanent AND verified.
-- Email signups get it when they click the confirmation link; Google and
-- admin-created confirmed accounts get it straight away. Guests never do.
-- At most once per account (unique index above).
-- ---------------------------------------------------------------------
create or replace function public.grant_signup_bonus_if_eligible()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) = false
     and new.email_confirmed_at is not null
     and not exists (
       select 1 from public.coin_lots
       where user_id = new.id and source = 'signup_bonus'
     )
  then
    perform public._grant_coins(new.id, 25, 'signup_bonus', true, null);
  end if;
  return new;
end;
$$;

create trigger grant_signup_bonus_on_insert
  after insert on auth.users
  for each row execute function public.grant_signup_bonus_if_eligible();

create trigger grant_signup_bonus_on_update
  after update of email_confirmed_at, is_anonymous on auth.users
  for each row execute function public.grant_signup_bonus_if_eligible();

revoke all on function public.grant_signup_bonus_if_eligible() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Server-only functions (service_role). Called from /api/chat
-- (lib/chat/generate.ts) after it has verified, through the caller's own
-- RLS-scoped session, that the companion and conversation are theirs.
-- ---------------------------------------------------------------------

-- Saves a companion's message(s) and marks the user messages it answered,
-- in one transaction. Each part gets its own real timestamp
-- (clock_timestamp, not now(), which is fixed for the whole transaction).
create or replace function public.record_companion_messages(
  p_user_id uuid,
  p_conversation_id uuid,
  p_texts text[],
  p_answered_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid := case when coalesce(array_length(p_texts, 1), 0) > 1 then gen_random_uuid() else null end;
  v_text text;
  v_count integer := 0;
begin
  if not exists (
    select 1 from public.conversations
    where id = p_conversation_id and user_id = p_user_id
  ) then
    raise exception 'conversation % not found for user', p_conversation_id;
  end if;

  foreach v_text in array coalesce(p_texts, '{}') loop
    insert into public.messages (conversation_id, user_id, sender, content, group_id, created_at)
    values (p_conversation_id, p_user_id, 'companion', v_text, v_group, clock_timestamp());
    v_count := v_count + 1;
  end loop;

  if coalesce(array_length(p_answered_ids, 1), 0) > 0 then
    update public.messages
    set answered_at = now()
    where id = any (p_answered_ids)
      and conversation_id = p_conversation_id
      and user_id = p_user_id
      and sender = 'user'
      and answered_at is null;
  end if;

  return v_count;
end;
$$;

-- Returns the Coin charged for each listed message, once per message.
-- Messages that were never charged (or already refunded) are skipped.
-- Returns how many Coins came back.
create or replace function public.refund_message_coins(
  p_user_id uuid,
  p_message_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_charge record;
  v_inserted bigint;
  v_refunded integer := 0;
begin
  perform public._lock_coin_owner(p_user_id);

  for v_charge in
    select message_id, lot_id, -delta as amount
    from public.coin_ledger
    where user_id = p_user_id
      and reason = 'message'
      and message_id = any (coalesce(p_message_ids, '{}'))
  loop
    insert into public.coin_ledger (user_id, delta, reason, lot_id, message_id)
    values (p_user_id, v_charge.amount, 'message_refund', v_charge.lot_id, v_charge.message_id)
    on conflict (message_id) where reason = 'message_refund' do nothing
    returning id into v_inserted;

    if v_inserted is not null then
      if v_charge.lot_id is not null then
        update public.coin_lots
        set remaining = least(amount, remaining + v_charge.amount)
        where id = v_charge.lot_id;
      end if;
      v_refunded := v_refunded + v_charge.amount;
    end if;
    v_inserted := null;
  end loop;

  return v_refunded;
end;
$$;

-- Manual changes, for the admin script (scripts/coins-admin.mjs): a
-- positive amount adds a free batch, a negative one spends Coins in the
-- usual order (free first). Returns the new balance.
create or replace function public.admin_adjust_coins(
  p_user_id uuid,
  p_delta integer,
  p_note text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_delta = 0 then
    raise exception 'delta must not be 0';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'user % not found', p_user_id;
  end if;

  if p_delta > 0 then
    perform public._grant_coins(p_user_id, p_delta, 'admin_grant', true, p_note);
  else
    perform public._spend_coins(p_user_id, -p_delta, 'admin_adjust', null, p_note);
  end if;

  return (
    select coalesce(sum(remaining), 0)::integer
    from public.coin_lots
    where user_id = p_user_id and (expires_at is null or expires_at > now())
  );
end;
$$;

revoke all on function public.record_companion_messages(uuid, uuid, text[], uuid[]) from public, anon, authenticated;
revoke all on function public.refund_message_coins(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.admin_adjust_coins(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.record_companion_messages(uuid, uuid, text[], uuid[]) to service_role;
grant execute on function public.refund_message_coins(uuid, uuid[]) to service_role;
grant execute on function public.admin_adjust_coins(uuid, integer, text) to service_role;

-- ---------------------------------------------------------------------
-- One-time grants for accounts that already exist.
-- ---------------------------------------------------------------------
-- Testers: 500 Coins for every existing real (non-guest) account.
do $$
declare
  v_user record;
begin
  for v_user in
    select id from auth.users where coalesce(is_anonymous, false) = false
  loop
    perform public._grant_coins(v_user.id, 500, 'tester_grant', true, 'Launch grant for existing testers');
  end loop;
end;
$$;

-- Existing verified accounts also get their sign-up bonus, so nobody is
-- treated differently from a brand-new account.
do $$
declare
  v_user record;
begin
  for v_user in
    select id from auth.users
    where coalesce(is_anonymous, false) = false and email_confirmed_at is not null
  loop
    perform public._grant_coins(v_user.id, 25, 'signup_bonus', true, null);
  end loop;
end;
$$;
