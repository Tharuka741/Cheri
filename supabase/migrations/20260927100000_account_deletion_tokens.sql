-- Chèri Supabase migration — real account deletion (PROGRESS.md §40).
--
-- One-time tokens for the emailed "confirm account deletion" link, used by
-- accounts that have no password to re-enter (Google sign-in). Only a
-- SHA-256 hash of each token is stored, so a leaked row can't be turned
-- back into a working link. Tokens expire after 30 minutes and are marked
-- used on redemption; deleting the user removes their tokens via the FK.
--
-- Same access model as guest_claim_tickets/login_claim_tokens: RLS on,
-- zero client-facing policies, no grants to anon/authenticated. Only the
-- server (service-role client in lib/account/*) ever reads or writes it.

create table public.account_deletion_tokens (
  token_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index account_deletion_tokens_user_id_idx on public.account_deletion_tokens (user_id);

alter table public.account_deletion_tokens enable row level security;

revoke all on table public.account_deletion_tokens from public, anon, authenticated;
