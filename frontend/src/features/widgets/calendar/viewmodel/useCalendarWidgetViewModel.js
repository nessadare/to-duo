import { useMemo, useCallback } from "react";
import {
  useEvents,
  useCreateEvent,
  useUpdateEvent,
  useDeleteEvent,
} from "../model/calendar.queries";

function sortByStartAt(events) {
  return [...(events ?? [])].sort(
    (a, b) => new Date(a.startAt) - new Date(b.startAt),
  );
}

function useCalendarWidgetViewModel(widgetId) {
  const { data, isLoading } = useEvents(widgetId);
  const createMutation = useCreateEvent(widgetId);
  const updateMutation = useUpdateEvent(widgetId);
  const deleteMutation = useDeleteEvent(widgetId);

  const events = useMemo(() => sortByStartAt(data?.events), [data]);

  const createEvent = useCallback(
    (event) => createMutation.mutateAsync(event),
    [createMutation],
  );

  const updateEvent = useCallback(
    (eventId, updates) =>
      updateMutation.mutateAsync({ eventId, updates }),
    [updateMutation],
  );

  const deleteEvent = useCallback(
    (eventId) => deleteMutation.mutateAsync(eventId),
    [deleteMutation],
  );

  return {
    events,
    isLoading,
    createEvent,
    updateEvent,
    deleteEvent,
  };
}

export { useCalendarWidgetViewModel };
