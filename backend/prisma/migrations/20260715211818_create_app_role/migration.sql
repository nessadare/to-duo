-- Non-superuser application role so RLS policies are actually enforced against
-- the connection the running app (and integration tests) use. Postgres
-- superusers bypass RLS unconditionally, even with FORCE ROW LEVEL SECURITY —
-- migrations must keep running as the cluster's superuser (CREATE ROLE and
-- ALTER TABLE ownership require it), but the app itself must not.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tout_app') THEN
    CREATE ROLE tout_app LOGIN PASSWORD 'tout_app_dev_password' NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO tout_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tout_app;

-- Applies to tables created by later migrations (always run as the superuser)
-- so they don't silently lack grants until someone remembers to add them.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tout_app;
