-- Chèri Coins, part 2 of 2: switch on charging and lock down `messages`.
-- Apply ONLY after the code that saves companion messages through
-- record_companion_messages() (part 1) is deployed: from here on the
-- browser can no longer save companion messages itself, so older code's
-- replies would fail. Design: PROGRESS.md §53.

-- ---------------------------------------------------------------------
-- Charge 1 Coin for every message a user sends.
--
-- AFTER INSERT, not BEFORE: RLS's WITH CHECK has already passed by then, so
-- a caller can't use the "insufficient_coins" error to learn anything about
-- a conversation that isn't theirs. Raising here still undoes the insert.
--
-- Only requests made with a signed-in user's JWT are charged. The server's
-- service_role key and direct SQL (migrations, the dashboard) aren't, so
-- tests and admin scripts can seed history.
-- ---------------------------------------------------------------------
create or replace function public.spend_coin_on_user_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender <> 'user' then
    return new;
  end if;
  if coalesce((select auth.jwt()) ->> 'role', '') <> 'authenticated' then
    return new;
  end if;

  if char_length(new.content) > 1000 then
    raise exception 'message_too_long' using errcode = 'P0001', hint = 'message_too_long';
  end if;

  perform public._spend_coins(new.user_id, 1, 'message', new.id, null);
  return new;
end;
$$;

create trigger spend_coin_on_user_message
  after insert on public.messages
  for each row execute function public.spend_coin_on_user_message();

revoke all on function public.spend_coin_on_user_message() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Browsers may only save messages as the user...
-- ---------------------------------------------------------------------
drop policy messages_insert_own on public.messages;
create policy messages_insert_own on public.messages
  for insert
  with check (
    sender = 'user'
    and exists (
      select 1 from public.conversations conv
      where conv.id = conversation_id and conv.user_id = (select auth.uid())
    )
  );

-- ...and may only change the "seen" time on existing messages. Before this,
-- a browser could rewrite an old message's text and ask for a new reply.
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;
