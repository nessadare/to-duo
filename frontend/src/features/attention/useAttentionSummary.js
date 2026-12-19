import { useQueries } from "@tanstack/react-query";
import { fetchEvents } from "../widgets/calendar/model/calendar.api";
import { fetchTasks } from "../widgets/task/model/task.api";

function toDateValue(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfLocalDay(date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function isSameLocalDay(value, referenceDate) {
  const parsed = toDateValue(value);
  if (!parsed) return false;
  return (
    startOfLocalDay(parsed).getTime() ===
    startOfLocalDay(referenceDate).getTime()
  );
}

function isTaskRelevant(task, referenceDate = new Date()) {
  if (!task || task.done) return false;
  if (task.today) return true;
  if (!task.dueDate) return false;
  const due = task.dueDate.split("T")[0]; // assumes ISO string
  const today = referenceDate.toISOString().split("T")[0];
  return due <= today; // includes today and overdue
}

function isEventRelevant(event, referenceDate = new Date()) {
  if (!event) return false;
  return isSameLocalDay(event.startAt, referenceDate);
}

function buildTaskItem(task, tile) {
  const dueDate = toDateValue(task.dueDate);
  return {
    id: `${tile?.id ?? "tile"}-${task.id}`,
    kind: "task",
    tileId: tile?.id ?? null,
    widgetId: task.widgetId ?? null,
    text: task.text || "Untitled task",
    dueDate: dueDate ? dueDate.toISOString() : null,
    overdue: dueDate
      ? startOfLocalDay(dueDate) < startOfLocalDay(new Date())
      : false,
  };
}

function buildEventItem(event, tile) {
  const startAt = toDateValue(event.startAt);
  return {
    id: `${tile?.id ?? "tile"}-${event.id}`,
    kind: "event",
    tileId: tile?.id ?? null,
    widgetId: event.widgetId ?? null,
    text: event.title || "Untitled event",
    dueDate: startAt ? startAt.toISOString() : null,
    overdue: false,
  };
}

function useAttentionSummary({ tiles = [] }) {
  const taskWidgetIds = tiles.flatMap((tile) =>
    (tile.widgets ?? [])
      .filter((widget) => widget?.type === "task")
      .map((widget) => ({ widgetId: widget.id, tile })),
  );

  const eventWidgetIds = tiles.flatMap((tile) =>
    (tile.widgets ?? [])
      .filter((widget) => widget?.type === "calendar")
      .map((widget) => ({ widgetId: widget.id, tile })),
  );

  const taskQueries = useQueries({
    queries: taskWidgetIds.map(({ widgetId, tile }) => ({
      queryKey: ["tasks", widgetId],
      queryFn: () => fetchTasks(widgetId),
      enabled: Boolean(widgetId),
      staleTime: 30_000,
      select: (data) => ({ tile, tasks: data?.tasks ?? [] }),
    })),
  });

  const eventQueries = useQueries({
    queries: eventWidgetIds.map(({ widgetId, tile }) => ({
      queryKey: ["events", widgetId],
      queryFn: () => fetchEvents(widgetId),
      enabled: Boolean(widgetId),
      staleTime: 30_000,
      select: (data) => ({ tile, events: data?.events ?? [] }),
    })),
  });

  const items = [];
  const tileMatches = new Map();

  for (const result of taskQueries) {
    const data = result?.data;
    if (!data?.tile || !Array.isArray(data.tasks)) continue;

    for (const task of data.tasks) {
      if (!isTaskRelevant(task)) continue;
      items.push(buildTaskItem(task, data.tile));
      tileMatches.set(data.tile.id, true);
    }
  }

  for (const result of eventQueries) {
    const data = result?.data;
    if (!data?.tile || !Array.isArray(data.events)) continue;

    for (const event of data.events) {
      if (!isEventRelevant(event)) continue;
      items.push(buildEventItem(event, data.tile));
      tileMatches.set(data.tile.id, true);
    }
  }

  const taskCount = items.filter((item) => item.kind === "task").length;
  const eventCount = items.filter((item) => item.kind === "event").length;

  return {
    taskCount,
    eventCount,
    items,
    tileMatches,
  };
}

export { useAttentionSummary };
