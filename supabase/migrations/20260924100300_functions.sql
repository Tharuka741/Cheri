-- Chèri Supabase migration — claim-mechanism functions (plan §3, §6).
-- Every SECURITY DEFINER function here has search_path locked to '' and
-- fully-qualified references, per plan §11's Security Advisor checklist.

-- ---------------------------------------------------------------------
-- Internal helper — the ONE reassignment implementation shared by both
-- redemption paths (claim_pending_signup, claim_via_login_token), so the
-- two paths can't silently drift apart (plan §6 "keep it simple enough to
-- reason about"). Not reachable by any client role — only ever called from
-- inside the two DEFINER functions below, which already independently
-- established that p_source is genuinely anonymous before calling this.
-- Re-checks it anyway as defense-in-depth against a bug in a future caller.
--
-- For each companion owned by p_source: if p_dest already has one with the
-- same featured_companion_id, the incoming one (and its conversation,
-- messages, memory) is discarded — the destination's existing instance
-- always survives, no merging (plan §3.C, deliberately deterministic).
-- Otherwise the companion, its conversation, and every one of its messages
-- are reassigned to p_dest atomically (fixes the messages.user_id gap from
-- plan §1/§3/§4 — a conversation and its messages must never disagree on
-- owner after a claim).
-- ---------------------------------------------------------------------
create or replace function public._reassign_guest_data(p_source uuid, p_dest uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_discard_map jsonb := '{}'::jsonb;
  rec record;
  v_survivor uuid;
begin
  if not exists (
    select 1 from auth.users u where u.id = p_source and u.is_anonymous = true
  ) then
    raise exception 'source must be an anonymous account';
  end if;

  if p_dest is null then
    raise exception 'destination is required';
  end if;

  for rec in
    select * from public.companions where user_id = p_source
  loop
    v_survivor := null;

    if rec.featured_companion_id is not null then
      select id into v_survivor
      from public.companions
      where user_id = p_dest and featured_companion_id = rec.featured_companion_id
      limit 1;
    end if;

    if v_survivor is not null then
      v_discard_map := v_discard_map || jsonb_build_object(rec.id::text, v_survivor::text);
      delete from public.companions where id = rec.id; -- cascades conversation + messages
    else
      update public.companions set user_id = p_dest where id = rec.id;
      update public.conversations set user_id = p_dest where companion_id = rec.id;
      update public.messages set user_id = p_dest
      where conversation_id in (
        select id from public.conversations where companion_id = rec.id
      );
    end if;
  end loop;

  return v_discard_map;
end;
$$;

revoke all on function public._reassign_guest_data(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- register_signup_claim — NOT client-reachable at all (plan §3.A/§6, the
-- revision that closed the "arbitrary account" residual risk). EXECUTE is
-- revoked from both authenticated and anon; the only caller that can ever
-- exist is the /api/auth/signup Route Handler, using the admin
-- (service-role) client, which independently verified p_anonymous_user_id
-- from the browser's own verified session and independently observed
-- p_permanent_user_id as the return value of a signUp() call it made
-- itself in the same request. Takes explicit id parameters (rather than
-- reading auth.uid()) because service-role calls carry no meaningful end-
-- user JWT to derive one from — there is no client in this function's call
-- chain, so this isn't a reintroduction of "trust a client-supplied id".
-- ---------------------------------------------------------------------
create or replace function public.register_signup_claim(
  p_anonymous_user_id uuid,
  p_permanent_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from auth.users u
    where u.id = p_anonymous_user_id and u.is_anonymous = true
  ) then
    raise exception 'source must be an anonymous account';
  end if;

  -- Defense-in-depth against a bug in our own server code (§6) — the
  -- threat model here is "did our Route Handler pass the right values",
  -- not "a malicious external client", since none can reach this function.
  if not exists (
    select 1 from auth.users u
    where u.id = p_permanent_user_id
      and u.is_anonymous = false
      and u.email_confirmed_at is null
      and u.created_at > now() - interval '15 minutes'
  ) then
    raise exception 'target must be a fresh, unconfirmed permanent account';
  end if;

  insert into public.guest_claim_tickets (anonymous_user_id, permanent_user_id, expires_at)
  values (p_anonymous_user_id, p_permanent_user_id, now() + interval '48 hours')
  on conflict (permanent_user_id) do nothing;
end;
$$;

revoke all on function public.register_signup_claim(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- claim_pending_signup — called from /auth/confirm immediately after
-- verifyOtp() establishes the session for the newly-verified permanent
-- account. Takes no parameters: destination is always auth.uid(), source is
-- resolved by looking up an unclaimed, unexpired ticket keyed by that same
-- destination id — never by anything the caller supplies.
-- ---------------------------------------------------------------------
create or replace function public.claim_pending_signup()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dest uuid := (select auth.uid());
  v_source uuid;
  v_discard_map jsonb;
begin
  if v_dest is null then
    raise exception 'authentication required';
  end if;

  select anonymous_user_id into v_source
  from public.guest_claim_tickets
  where permanent_user_id = v_dest
    and claimed_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('claimed', false);
  end if;

  if not exists (
    select 1 from auth.users u where u.id = v_source and u.is_anonymous = true
  ) then
    update public.guest_claim_tickets set claimed_at = now() where permanent_user_id = v_dest;
    return jsonb_build_object('claimed', false, 'reason', 'source_unavailable');
  end if;

  v_discard_map := public._reassign_guest_data(v_source, v_dest);

  update public.guest_claim_tickets set claimed_at = now() where permanent_user_id = v_dest;

  return jsonb_build_object('claimed', true, 'discardMap', v_discard_map);
end;
$$;

revoke all on function public.claim_pending_signup() from public, anon;
grant execute on function public.claim_pending_signup() to authenticated;

-- ---------------------------------------------------------------------
-- begin_guest_claim_for_login — mints a short-lived (5 min), single-use
-- token for the existing-account-login path. Self-scoped: always mints
-- against the CALLER's own session, never a parameter — this is what makes
-- "obtaining a valid token for someone else's anonymous session" structurally
-- impossible rather than merely unlikely (plan §3.B).
-- ---------------------------------------------------------------------
create or replace function public.begin_guest_claim_for_login()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_token uuid;
begin
  if v_caller is null then
    raise exception 'authentication required';
  end if;

  if not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'caller must be an anonymous session';
  end if;

  insert into public.login_claim_tokens (anonymous_user_id, expires_at)
  values (v_caller, now() + interval '5 minutes')
  returning token into v_token;

  return v_token;
end;
$$;

revoke all on function public.begin_guest_claim_for_login() from public, anon;
grant execute on function public.begin_guest_claim_for_login() to authenticated;

-- ---------------------------------------------------------------------
-- claim_via_login_token — redeems the token from above after the browser
-- has completed a real signInWithPassword into an existing account. The
-- ONLY input is the opaque token; anonymous_user_id is resolved from the
-- token row, never from a parameter. Single-use via the
-- "UPDATE ... WHERE used_at IS NULL RETURNING" pattern — a replay or a
-- guessed/constructed token simply matches nothing.
-- ---------------------------------------------------------------------
create or replace function public.claim_via_login_token(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dest uuid := (select auth.uid());
  v_source uuid;
  v_discard_map jsonb;
begin
  if v_dest is null then
    raise exception 'authentication required';
  end if;

  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'caller must not be an anonymous session';
  end if;

  update public.login_claim_tokens
  set used_at = now()
  where token = p_token
    and used_at is null
    and expires_at > now()
  returning anonymous_user_id into v_source;

  if not found then
    return jsonb_build_object('claimed', false);
  end if;

  if not exists (
    select 1 from auth.users u where u.id = v_source and u.is_anonymous = true
  ) then
    return jsonb_build_object('claimed', false, 'reason', 'source_unavailable');
  end if;

  v_discard_map := public._reassign_guest_data(v_source, v_dest);

  return jsonb_build_object('claimed', true, 'discardMap', v_discard_map);
end;
$$;

revoke all on function public.claim_via_login_token(uuid) from public, anon;
grant execute on function public.claim_via_login_token(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- delete_all_my_data — deliberately SECURITY INVOKER (plan §6), so ordinary
-- RLS stays active inside it. It can only ever delete rows RLS already says
-- auth.uid() owns, even if this function's body had a bug — cascades handle
-- conversations/messages.
-- ---------------------------------------------------------------------
create or replace function public.delete_all_my_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.companions where user_id = (select auth.uid());
$$;

revoke all on function public.delete_all_my_data() from public, anon;
grant execute on function public.delete_all_my_data() to authenticated;
