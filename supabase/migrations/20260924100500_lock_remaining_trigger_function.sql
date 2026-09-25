-- Chèri Supabase migration — lock down the remaining trigger-only function.
--
-- Found by direct verification (has_function_privilege check against
-- pg_proc), not by the Security Advisor's SECURITY DEFINER-focused checks —
-- set_message_owner() is SECURITY INVOKER so the advisor's SECURITY
-- DEFINER-specific rules didn't flag it, but it has the same underlying
-- grant-hygiene gap as handle_new_user/handle_user_confirmed (previous
-- migration): a trigger-only function left directly callable by anon and
-- authenticated by Postgres's default PUBLIC execute grant. Locking it down
-- for the same reason and by the same standard — least privilege, not
-- relying on "PostgREST probably wouldn't expose a trigger-typed function
-- anyway" as the actual control (plan §10).

revoke all on function public.set_message_owner() from public, anon, authenticated;
