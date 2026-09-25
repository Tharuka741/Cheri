-- Chèri Supabase migration — triggers (plan §13 step 2/3).

-- Creates a profiles row the moment auth.users gets one — for both
-- anonymous and permanent accounts. age_confirmed_at/preferred_language are
-- read from signUp()'s options.data (user_metadata) when present; anonymous
-- sign-ins don't set these and get null/'en' defaults, matching the app's
-- existing behavior (the 18+ gate only applies at real signup).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, preferred_language, age_confirmed_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'preferred_language', 'en'),
    case
      when (new.raw_user_meta_data ->> 'age_confirmed')::boolean is true then now()
      else null
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mirrors auth.users.email_confirmed_at -> profiles.email_verified_at the
-- moment it transitions from null to non-null. Informational only — the app
-- never gates data access on this column (plan §2/§4); it exists so the app
-- doesn't need to query the auth schema directly, which authenticated has no
-- grant on anyway.
create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    update public.profiles
    set email_verified_at = new.email_confirmed_at
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after update on auth.users
  for each row execute function public.handle_user_confirmed();

-- Populates messages.user_id from the parent conversation on every insert —
-- never trusts a client-supplied value. This is the INSERT-time half of the
-- ownership guarantee; the claim functions (see functions migration) handle
-- the UPDATE-time half explicitly, since a trigger here can't react to a
-- later ownership change on the parent conversation.
create or replace function public.set_message_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select conv.user_id into new.user_id
  from public.conversations conv
  where conv.id = new.conversation_id;

  if new.user_id is null then
    raise exception 'conversation % not found', new.conversation_id;
  end if;

  return new;
end;
$$;

create trigger set_message_owner_trigger
  before insert on public.messages
  for each row execute function public.set_message_owner();

-- updated_at bump helper — used explicitly by companions.touch()/
-- conversations.touch() call sites in application code, NOT as a blanket
-- trigger on every UPDATE. PROGRESS.md §17 documents a real bug from an
-- earlier version of this app where an unconditional updated_at-on-any-write
-- trigger caused a "said nothing" proactive check to still reorder the chat
-- list. Deliberately not adding that trigger here — updated_at stays an
-- explicit, application-controlled column.
