-- Sandbox and live Dialog records side by side.
--
-- Dev (sandbox key) and production (live key) share this database, and a
-- Dialog customer or transaction id only exists in the gateway that made
-- it. Every payments row now says which gateway it belongs to, so a sandbox
-- customer id is never sent to the live gateway (or the other way round).
-- Additive: existing rows are all sandbox, which is what the default gives
-- them. Safe to apply before deploying the code that uses it.

alter table public.payment_customers
  add column environment text not null default 'sandbox'
    check (environment in ('sandbox', 'live'));

-- One Dialog customer per user per gateway.
alter table public.payment_customers drop constraint payment_customers_pkey;
alter table public.payment_customers add primary key (user_id, environment);

alter table public.payment_orders
  add column environment text not null default 'sandbox'
    check (environment in ('sandbox', 'live'));
