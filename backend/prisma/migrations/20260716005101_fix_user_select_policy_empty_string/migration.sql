-- Postgres quirk: current_setting('app.current_user_id', true) only returns
-- NULL if that custom GUC has *never* been set in the session. Once it's been
-- set via set_config(..., true) even once (as rls.middleware.js does on every
-- authenticated request), it resets to '' (empty string) at transaction end —
-- not back to NULL — for the rest of that pooled connection's lifetime. The
-- original user_select policy only checked IS NULL, so any connection that had
-- ever served an authenticated request would then fail the "unauthenticated
-- login lookup" case for every later request reusing it. Treat both as unset.
ALTER POLICY user_select ON "User"
  USING (
    current_setting('app.current_user_id', true) IS NULL
    OR current_setting('app.current_user_id', true) = ''
    OR "id" = current_setting('app.current_user_id', true)
  );
