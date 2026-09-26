-- Chèri Supabase migration — remove the old "Delete everything" function.
--
-- delete_all_my_data() deleted a user's companions but left the account
-- itself in place, while the UI described it as deleting account data.
-- Replaced by real account deletion (/api/account/delete*, PROGRESS.md
-- §40), which deletes the auth.users row and lets the FK cascades remove
-- everything else.
--
-- Apply this AFTER the code that no longer calls it is deployed: the old
-- /you page calls this RPC, so dropping it first would break that button
-- on any still-running old deployment.

drop function if exists public.delete_all_my_data();
