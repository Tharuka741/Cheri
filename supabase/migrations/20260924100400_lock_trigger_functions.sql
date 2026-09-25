-- Chèri Supabase migration — lock down trigger-only functions.
--
-- Found by running `supabase db advisors --type security` against the
-- schema from the previous 4 migrations (plan §11/§13 step 15 — Security
-- Advisor run as part of implementation, not deferred to the end): both
-- auth.users trigger functions (handle_new_user, handle_user_confirmed)
-- were, by Postgres's default PUBLIC execute grant, callable directly as
-- PostgREST RPC endpoints by anon AND authenticated
-- (/rest/v1/rpc/handle_new_user, /rest/v1/rpc/handle_user_confirmed) — a
-- real, concrete finding, not a hypothetical. Neither function is meant to
-- ever be invoked except by the trigger mechanism itself; revoking EXECUTE
-- here does not affect their ability to fire as triggers (trigger
-- invocation doesn't go through the same grant check as a direct RPC call).
--
-- The other five SECURITY DEFINER functions the advisor also flagged as
-- "authenticated can execute" (begin_guest_claim_for_login,
-- claim_pending_signup, claim_via_login_token) are correctly, intentionally
-- callable by authenticated — that's the whole point of those three. The
-- advisor's job is to surface every SECURITY DEFINER exposure for a human
-- to confirm; this note is that confirmation. register_signup_claim,
-- _reassign_guest_data, and delete_all_my_data did not appear in the
-- report at all, confirming their grants were already correct.

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_confirmed() from public, anon, authenticated;
