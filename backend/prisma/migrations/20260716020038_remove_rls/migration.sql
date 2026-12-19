-- Reverts the RLS work from 20260715204309_enable_rls, 20260715211818_create_app_role,
-- and 20260716005101_fix_user_select_policy_empty_string.
--
-- Decision: this is a solo local-dev project with no deployment yet, and RLS
-- added real complexity (a second non-superuser role just to make policies
-- enforce, transaction-wrapped queries for connection-pool safety) that
-- produced two non-obvious Postgres bugs for a protection app-level
-- `WHERE userId = ...` filtering already provides. Every controller scopes
-- its own queries by req.userId, and every endpoint has a cross-user-isolation
-- test — that's the actual protection going forward. Revisit RLS before any
-- real deployment with real user data, while the schema is still this small.

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['User', 'Tile', 'Widget', 'Task', 'Subtask', 'ResourceItem', 'Note', 'CalendarEvent', 'MediaItem', 'SandboxItem']
  LOOP
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY %I ON %I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM tout_app;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM tout_app;
REVOKE USAGE ON SCHEMA public FROM tout_app;

-- DROP ROLE deliberately not run here: roles are cluster-wide but grants are
-- per-database, and Postgres checks ALL databases in the cluster for
-- dependencies before allowing a role to be dropped. Since this migration
-- runs against tout_db and tout_db_test separately, tout_app would still have
-- un-revoked grants in whichever database hasn't run this migration yet,
-- causing DROP ROLE to fail here. Drop it manually once both databases have
-- applied this migration: DROP ROLE tout_app;
