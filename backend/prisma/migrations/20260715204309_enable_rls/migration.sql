-- Enable Row-Level Security per SYSTEM_BLUEPRINT.md §10.
-- FORCE ROW LEVEL SECURITY makes policies apply even to the table owner
-- (the role that ran this migration), not just other roles connecting later.
-- Every policy compares against current_setting('app.current_user_id', true),
-- which auth.middleware.js sets per-request (Micro-task 4). The `true` (missing_ok)
-- argument returns NULL instead of raising when unset, so pre-auth queries don't error.

-- ── User ────────────────────────────────────────────────────────────────────
-- Special-cased: register (INSERT) and login (SELECT by email) both run before
-- app.current_user_id exists, so this table can't be locked to "self only" the
-- way every other table is. SELECT is permitted when no session var is set
-- (pre-auth) or when it matches the caller's own id (post-auth "get my profile"
-- style calls). This relies on auth.controller.js's login query already scoping
-- to WHERE email = $1 — RLS alone doesn't restrict *which* row an unauthenticated
-- caller can ask for, only that legitimate authenticated callers stay self-scoped.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'User' AND policyname = 'user_select') THEN
    CREATE POLICY user_select ON "User"
      FOR SELECT
      USING (current_setting('app.current_user_id', true) IS NULL OR "id" = current_setting('app.current_user_id', true));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'User' AND policyname = 'user_insert') THEN
    CREATE POLICY user_insert ON "User"
      FOR INSERT
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'User' AND policyname = 'user_update') THEN
    CREATE POLICY user_update ON "User"
      FOR UPDATE
      USING ("id" = current_setting('app.current_user_id', true));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'User' AND policyname = 'user_delete') THEN
    CREATE POLICY user_delete ON "User"
      FOR DELETE
      USING ("id" = current_setting('app.current_user_id', true));
  END IF;
END $$;

-- ── Tile ─────────────────────────────────────────────────────────────────────
ALTER TABLE "Tile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tile" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Tile' AND policyname = 'tile_select') THEN
    CREATE POLICY tile_select ON "Tile" FOR SELECT USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Tile' AND policyname = 'tile_insert') THEN
    CREATE POLICY tile_insert ON "Tile" FOR INSERT WITH CHECK ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Tile' AND policyname = 'tile_update') THEN
    CREATE POLICY tile_update ON "Tile" FOR UPDATE USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Tile' AND policyname = 'tile_delete') THEN
    CREATE POLICY tile_delete ON "Tile" FOR DELETE USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
END $$;

-- ── Widget (owned via Tile.userId) ────────────────────────────────────────────
ALTER TABLE "Widget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Widget" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Widget' AND policyname = 'widget_select') THEN
    CREATE POLICY widget_select ON "Widget" FOR SELECT
      USING (EXISTS (SELECT 1 FROM "Tile" WHERE "Tile"."id" = "Widget"."tileId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Widget' AND policyname = 'widget_insert') THEN
    CREATE POLICY widget_insert ON "Widget" FOR INSERT
      WITH CHECK (EXISTS (SELECT 1 FROM "Tile" WHERE "Tile"."id" = "Widget"."tileId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Widget' AND policyname = 'widget_update') THEN
    CREATE POLICY widget_update ON "Widget" FOR UPDATE
      USING (EXISTS (SELECT 1 FROM "Tile" WHERE "Tile"."id" = "Widget"."tileId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Widget' AND policyname = 'widget_delete') THEN
    CREATE POLICY widget_delete ON "Widget" FOR DELETE
      USING (EXISTS (SELECT 1 FROM "Tile" WHERE "Tile"."id" = "Widget"."tileId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
END $$;

-- ── Task (owned via Widget → Tile.userId) ─────────────────────────────────────
ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Task" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Task' AND policyname = 'task_select') THEN
    CREATE POLICY task_select ON "Task" FOR SELECT
      USING (EXISTS (
        SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Widget"."id" = "Task"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Task' AND policyname = 'task_insert') THEN
    CREATE POLICY task_insert ON "Task" FOR INSERT
      WITH CHECK (EXISTS (
        SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Widget"."id" = "Task"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Task' AND policyname = 'task_update') THEN
    CREATE POLICY task_update ON "Task" FOR UPDATE
      USING (EXISTS (
        SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Widget"."id" = "Task"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Task' AND policyname = 'task_delete') THEN
    CREATE POLICY task_delete ON "Task" FOR DELETE
      USING (EXISTS (
        SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Widget"."id" = "Task"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
END $$;

-- ── Subtask (owned via Task → Widget → Tile.userId) ──────────────────────────
ALTER TABLE "Subtask" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subtask" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Subtask' AND policyname = 'subtask_select') THEN
    CREATE POLICY subtask_select ON "Subtask" FOR SELECT
      USING (EXISTS (
        SELECT 1 FROM "Task" JOIN "Widget" ON "Widget"."id" = "Task"."widgetId" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Task"."id" = "Subtask"."taskId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Subtask' AND policyname = 'subtask_insert') THEN
    CREATE POLICY subtask_insert ON "Subtask" FOR INSERT
      WITH CHECK (EXISTS (
        SELECT 1 FROM "Task" JOIN "Widget" ON "Widget"."id" = "Task"."widgetId" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Task"."id" = "Subtask"."taskId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Subtask' AND policyname = 'subtask_update') THEN
    CREATE POLICY subtask_update ON "Subtask" FOR UPDATE
      USING (EXISTS (
        SELECT 1 FROM "Task" JOIN "Widget" ON "Widget"."id" = "Task"."widgetId" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Task"."id" = "Subtask"."taskId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Subtask' AND policyname = 'subtask_delete') THEN
    CREATE POLICY subtask_delete ON "Subtask" FOR DELETE
      USING (EXISTS (
        SELECT 1 FROM "Task" JOIN "Widget" ON "Widget"."id" = "Task"."widgetId" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId"
        WHERE "Task"."id" = "Subtask"."taskId" AND "Tile"."userId" = current_setting('app.current_user_id', true)
      ));
  END IF;
END $$;

-- ── ResourceItem (owned via Widget → Tile.userId) ────────────────────────────
ALTER TABLE "ResourceItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ResourceItem" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ResourceItem' AND policyname = 'resourceitem_select') THEN
    CREATE POLICY resourceitem_select ON "ResourceItem" FOR SELECT
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "ResourceItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ResourceItem' AND policyname = 'resourceitem_insert') THEN
    CREATE POLICY resourceitem_insert ON "ResourceItem" FOR INSERT
      WITH CHECK (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "ResourceItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ResourceItem' AND policyname = 'resourceitem_update') THEN
    CREATE POLICY resourceitem_update ON "ResourceItem" FOR UPDATE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "ResourceItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ResourceItem' AND policyname = 'resourceitem_delete') THEN
    CREATE POLICY resourceitem_delete ON "ResourceItem" FOR DELETE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "ResourceItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
END $$;

-- ── Note (owned via Widget → Tile.userId) ────────────────────────────────────
ALTER TABLE "Note" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Note" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Note' AND policyname = 'note_select') THEN
    CREATE POLICY note_select ON "Note" FOR SELECT
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "Note"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Note' AND policyname = 'note_insert') THEN
    CREATE POLICY note_insert ON "Note" FOR INSERT
      WITH CHECK (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "Note"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Note' AND policyname = 'note_update') THEN
    CREATE POLICY note_update ON "Note" FOR UPDATE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "Note"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'Note' AND policyname = 'note_delete') THEN
    CREATE POLICY note_delete ON "Note" FOR DELETE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "Note"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
END $$;

-- ── CalendarEvent (owned via Widget → Tile.userId) ───────────────────────────
ALTER TABLE "CalendarEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CalendarEvent" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'CalendarEvent' AND policyname = 'calendarevent_select') THEN
    CREATE POLICY calendarevent_select ON "CalendarEvent" FOR SELECT
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "CalendarEvent"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'CalendarEvent' AND policyname = 'calendarevent_insert') THEN
    CREATE POLICY calendarevent_insert ON "CalendarEvent" FOR INSERT
      WITH CHECK (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "CalendarEvent"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'CalendarEvent' AND policyname = 'calendarevent_update') THEN
    CREATE POLICY calendarevent_update ON "CalendarEvent" FOR UPDATE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "CalendarEvent"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'CalendarEvent' AND policyname = 'calendarevent_delete') THEN
    CREATE POLICY calendarevent_delete ON "CalendarEvent" FOR DELETE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "CalendarEvent"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
END $$;

-- ── MediaItem (owned via Widget → Tile.userId) ───────────────────────────────
ALTER TABLE "MediaItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MediaItem" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'MediaItem' AND policyname = 'mediaitem_select') THEN
    CREATE POLICY mediaitem_select ON "MediaItem" FOR SELECT
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "MediaItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'MediaItem' AND policyname = 'mediaitem_insert') THEN
    CREATE POLICY mediaitem_insert ON "MediaItem" FOR INSERT
      WITH CHECK (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "MediaItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'MediaItem' AND policyname = 'mediaitem_update') THEN
    CREATE POLICY mediaitem_update ON "MediaItem" FOR UPDATE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "MediaItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'MediaItem' AND policyname = 'mediaitem_delete') THEN
    CREATE POLICY mediaitem_delete ON "MediaItem" FOR DELETE
      USING (EXISTS (SELECT 1 FROM "Widget" JOIN "Tile" ON "Tile"."id" = "Widget"."tileId" WHERE "Widget"."id" = "MediaItem"."widgetId" AND "Tile"."userId" = current_setting('app.current_user_id', true)));
  END IF;
END $$;

-- ── SandboxItem ───────────────────────────────────────────────────────────────
ALTER TABLE "SandboxItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SandboxItem" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'SandboxItem' AND policyname = 'sandboxitem_select') THEN
    CREATE POLICY sandboxitem_select ON "SandboxItem" FOR SELECT USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'SandboxItem' AND policyname = 'sandboxitem_insert') THEN
    CREATE POLICY sandboxitem_insert ON "SandboxItem" FOR INSERT WITH CHECK ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'SandboxItem' AND policyname = 'sandboxitem_update') THEN
    CREATE POLICY sandboxitem_update ON "SandboxItem" FOR UPDATE USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'SandboxItem' AND policyname = 'sandboxitem_delete') THEN
    CREATE POLICY sandboxitem_delete ON "SandboxItem" FOR DELETE USING ("userId" = current_setting('app.current_user_id', true));
  END IF;
END $$;
