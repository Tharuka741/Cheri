-- Coin purchases through Dialog Pay Business (Genie Business) IPG.
-- PROGRESS.md §53, Step 3. Additive: safe to apply before the code that
-- uses it is deployed (nothing calls it yet).
--
-- Flow: the server creates a payment_orders row (price taken from
-- lib/coins/packs.ts, never from the browser), asks Dialog for a payment,
-- and sends the user to Dialog's page. When Dialog says the payment is
-- CONFIRMED (its notification, or the return page asking), the server
-- re-reads the transaction from Dialog's API and calls
-- fulfil_payment_order(), which adds the Coins exactly once.

-- ---------------------------------------------------------------------
-- payment_customers: the Dialog customer record each user's saved cards
-- hang off. Card details stay with Dialog; we only keep their customer id.
-- ---------------------------------------------------------------------
create table public.payment_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  provider text not null default 'genie' check (provider = 'genie'),
  customer_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.payment_customers enable row level security;
revoke all on public.payment_customers from anon, authenticated, public;
-- No policies and no grants: only the server (service role) touches it.

-- ---------------------------------------------------------------------
-- payment_orders: one row per purchase attempt.
-- ---------------------------------------------------------------------
create table public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id text not null,
  -- Copied from the pack at checkout, so later price changes don't
  -- rewrite history. Whole rupees; Dialog gets amount_lkr * 100 (cents).
  amount_lkr integer not null check (amount_lkr > 0),
  coins integer not null check (coins > 0),
  bonus_coins integer not null default 0 check (bonus_coins >= 0),
  currency text not null default 'LKR' check (currency = 'LKR'),
  -- 'saved_card' = charged to a card Dialog already holds for this user.
  method text not null default 'hosted' check (method in ('hosted', 'saved_card')),
  status text not null default 'created'
    check (status in ('created', 'pending', 'paid', 'failed', 'cancelled', 'refunded')),
  provider_transaction_id text unique,
  -- Last state Dialog reported (INITIATED, QR_CODE_GENERATED, CONFIRMED, ...).
  provider_state text,
  last_error text,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payment_orders_user_created_idx on public.payment_orders (user_id, created_at desc);

alter table public.payment_orders enable row level security;
create policy payment_orders_select_own on public.payment_orders
  for select using ((select auth.uid()) = user_id);
revoke all on public.payment_orders from anon, authenticated, public;
grant select on public.payment_orders to authenticated;

-- Purchased batches point at the order they came from.
alter table public.coin_lots
  add constraint coin_lots_order_id_fkey
  foreign key (order_id) references public.payment_orders (id) on delete set null;
alter table public.coin_ledger
  add constraint coin_ledger_order_id_fkey
  foreign key (order_id) references public.payment_orders (id) on delete set null;

-- Ledger reasons for a pack's bonus Coins and for a manual pack refund.
alter table public.coin_ledger drop constraint coin_ledger_reason_check;
alter table public.coin_ledger add constraint coin_ledger_reason_check
  check (reason in ('signup_bonus', 'tester_grant', 'admin_grant', 'admin_adjust',
                    'purchase', 'purchase_bonus', 'purchase_refund',
                    'message', 'message_refund'));

-- At most one purchased batch and one bonus batch per order: what makes
-- fulfilment idempotent even if the status check below were ever bypassed.
create unique index coin_lots_one_purchase_per_order
  on public.coin_lots (order_id) where source = 'purchase';
create unique index coin_lots_one_purchase_bonus_per_order
  on public.coin_lots (order_id) where source = 'purchase_bonus';

-- ---------------------------------------------------------------------
-- fulfil_payment_order: marks the order paid and adds its Coins, once.
-- The caller has already re-read the transaction from Dialog's API; this
-- still re-checks that the amount and currency Dialog confirmed match the
-- order. Returns {"status": "paid", "already": bool}.
-- ---------------------------------------------------------------------
create or replace function public.fulfil_payment_order(
  p_order_id uuid,
  p_provider_transaction_id text,
  p_amount_cents bigint,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.payment_orders%rowtype;
  v_lot uuid;
begin
  select * into v_order from public.payment_orders where id = p_order_id for update;
  if not found then
    raise exception 'order % not found', p_order_id;
  end if;
  if v_order.status in ('paid', 'refunded') then
    return jsonb_build_object('status', v_order.status, 'already', true);
  end if;
  if v_order.provider_transaction_id is distinct from p_provider_transaction_id then
    raise exception 'transaction id mismatch for order %', p_order_id;
  end if;
  if p_amount_cents <> v_order.amount_lkr::bigint * 100 or upper(p_currency) <> v_order.currency then
    raise exception 'amount mismatch for order %: got % %', p_order_id, p_amount_cents, p_currency;
  end if;

  perform public._lock_coin_owner(v_order.user_id);

  insert into public.coin_lots (user_id, source, is_bonus, amount, remaining, order_id)
  values (v_order.user_id, 'purchase', false, v_order.coins, v_order.coins, v_order.id)
  returning id into v_lot;
  insert into public.coin_ledger (user_id, delta, reason, lot_id, order_id)
  values (v_order.user_id, v_order.coins, 'purchase', v_lot, v_order.id);

  if v_order.bonus_coins > 0 then
    insert into public.coin_lots (user_id, source, is_bonus, amount, remaining, order_id)
    values (v_order.user_id, 'purchase_bonus', true, v_order.bonus_coins, v_order.bonus_coins, v_order.id)
    returning id into v_lot;
    insert into public.coin_ledger (user_id, delta, reason, lot_id, order_id)
    values (v_order.user_id, v_order.bonus_coins, 'purchase_bonus', v_lot, v_order.id);
  end if;

  update public.payment_orders
  set status = 'paid', provider_state = 'CONFIRMED', paid_at = now(), updated_at = now(), last_error = null
  where id = v_order.id;

  return jsonb_build_object('status', 'paid', 'already', false);
end;
$$;

-- ---------------------------------------------------------------------
-- refund_payment_order: for the admin script, after the money has been
-- refunded by hand in Dialog's portal. Takes back what's left of the
-- order's Coins (purchased and bonus). Refuses if any purchased Coin from
-- the pack was used, unless p_force (Refund Policy: unused packs only).
-- Returns the number of Coins taken back.
-- ---------------------------------------------------------------------
create or replace function public.refund_payment_order(
  p_order_id uuid,
  p_note text,
  p_force boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.payment_orders%rowtype;
  v_lot record;
  v_taken integer := 0;
begin
  select * into v_order from public.payment_orders where id = p_order_id for update;
  if not found then
    raise exception 'order % not found', p_order_id;
  end if;
  if v_order.status <> 'paid' then
    raise exception 'order % is %, not paid', p_order_id, v_order.status;
  end if;

  perform public._lock_coin_owner(v_order.user_id);

  if not p_force and exists (
    select 1 from public.coin_lots
    where order_id = v_order.id and source = 'purchase' and remaining < amount
  ) then
    raise exception 'pack_used: some Coins from order % were already spent (pass force to refund anyway)', p_order_id;
  end if;

  for v_lot in
    select id, remaining from public.coin_lots
    where order_id = v_order.id and source in ('purchase', 'purchase_bonus') and remaining > 0
  loop
    update public.coin_lots set remaining = 0 where id = v_lot.id;
    insert into public.coin_ledger (user_id, delta, reason, lot_id, order_id, note)
    values (v_order.user_id, -v_lot.remaining, 'purchase_refund', v_lot.id, v_order.id, p_note);
    v_taken := v_taken + v_lot.remaining;
  end loop;

  update public.payment_orders
  set status = 'refunded', refunded_at = now(), updated_at = now()
  where id = v_order.id;

  return v_taken;
end;
$$;

revoke all on function public.fulfil_payment_order(uuid, text, bigint, text) from public, anon, authenticated;
revoke all on function public.refund_payment_order(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.fulfil_payment_order(uuid, text, bigint, text) to service_role;
grant execute on function public.refund_payment_order(uuid, text, boolean) to service_role;
