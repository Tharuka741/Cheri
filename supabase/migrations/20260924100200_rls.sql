-- Chèri Supabase migration — RLS policies + grants (plan §5, §10 grants).
-- Every policy uses (select auth.uid()) — the subselect form Supabase
-- documents so the planner caches the value once per statement instead of
-- re-evaluating it per row.

alter table public.profiles enable row level security;
alter table public.companions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.guest_claim_tickets enable row level security;
alter table public.login_claim_tokens enable row level security;

-- ---------------------------------------------------------------------
-- profiles: read/update own row only. No client-facing INSERT (the
-- handle_new_user trigger creates it) and no DELETE (account deletion goes
-- through Supabase Auth admin, which cascades via the auth.users FK).
-- ---------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select
  using ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------
-- companions: full CRUD, own rows only.
-- ---------------------------------------------------------------------
create policy companions_select_own on public.companions
  for select
  using ((select auth.uid()) = user_id);

create policy companions_insert_own on public.companions
  for insert
  with check ((select auth.uid()) = user_id);

create policy companions_update_own on public.companions
  for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy companions_delete_own on public.companions
  for delete
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- conversations: WITH CHECK is chained to the parent companion's ownership
-- too, not just "is the new row's user_id me" — plugs the ID-manipulation
-- gap where a valid companion_id belonging to someone else could otherwise
-- be paired with the attacker's own (honest) user_id. Plan §5/§9.
-- ---------------------------------------------------------------------
create policy conversations_select_own on public.conversations
  for select
  using ((select auth.uid()) = user_id);

create policy conversations_insert_own on public.conversations
  for insert
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.companions c
      where c.id = companion_id and c.user_id = (select auth.uid())
    )
  );

create policy conversations_update_own on public.conversations
  for update
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.companions c
      where c.id = companion_id and c.user_id = (select auth.uid())
    )
  );

create policy conversations_delete_own on public.conversations
  for delete
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- messages: same chained-ownership INSERT pattern via the parent
-- conversation. SELECT/UPDATE/DELETE are a fast, indexed check against the
-- trigger-populated user_id column (no join needed on the hot path).
-- ---------------------------------------------------------------------
create policy messages_select_own on public.messages
  for select
  using ((select auth.uid()) = user_id);

create policy messages_insert_own on public.messages
  for insert
  with check (
    exists (
      select 1 from public.conversations conv
      where conv.id = conversation_id and conv.user_id = (select auth.uid())
    )
  );

create policy messages_update_own on public.messages
  for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy messages_delete_own on public.messages
  for delete
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- guest_claim_tickets / login_claim_tokens: RLS enabled, deliberately ZERO
-- client-facing policies (default-deny) — every read/write goes through a
-- SECURITY DEFINER function. Grants below reinforce this at the table
-- privilege level too (plan §10: don't rely on RLS alone).
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Postgres grants — least privilege, not relying on RLS alone (plan §10).
-- anon (no session at all) gets nothing on any of these 6 tables: there is
-- no legitimate anonymous-without-even-anonymous-auth use case here, since
-- guest previews are real `authenticated`-role anonymous sessions.
-- ---------------------------------------------------------------------
revoke all on public.profiles from anon, authenticated, public;
revoke all on public.companions from anon, authenticated, public;
revoke all on public.conversations from anon, authenticated, public;
revoke all on public.messages from anon, authenticated, public;
revoke all on public.guest_claim_tickets from anon, authenticated, public;
revoke all on public.login_claim_tokens from anon, authenticated, public;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.companions to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
-- guest_claim_tickets / login_claim_tokens: intentionally no grants to
-- authenticated or anon at all. service_role bypasses table grants
-- entirely, which is what lets the SECURITY DEFINER functions still work.
