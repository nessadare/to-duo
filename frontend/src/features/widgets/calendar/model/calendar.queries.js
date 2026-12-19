import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createEvent,
  deleteEvent,
  fetchEvents,
  reorderEvents,
  updateEvent,
} from "./calendar.api";

function useEvents(widgetId) {
  return useQuery({
    queryKey: ["events", widgetId],
    queryFn: () => fetchEvents(widgetId),
    enabled: Boolean(widgetId),
  });
}

function useCreateEvent(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event) => createEvent(widgetId, event),
    onMutate: async (event) => {
      await queryClient.cancelQueries({ queryKey: ["events", widgetId] });
      const previous = queryClient.getQueryData(["events", widgetId]);
      const optimisticEvent = {
        id: `optimistic-event-${Date.now()}`,
        title: event.title,
        startAt: event.startAt,
        endAt: event.endAt,
        location: event.location ?? null,
        color: event.color ?? null,
      };

      queryClient.setQueryData(["events", widgetId], (current) => {
        if (!current?.events) return { events: [optimisticEvent] };
        return { ...current, events: [...current.events, optimisticEvent] };
      });

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["events", widgetId], context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["events", widgetId] }),
  });
}

function useUpdateEvent(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, updates }) => updateEvent(eventId, updates),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["events", widgetId] }),
  });
}

function useDeleteEvent(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteEvent,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["events", widgetId] }),
  });
}

function useReorderEvents(widgetId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (calendarEventIds) => reorderEvents(widgetId, calendarEventIds),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["events", widgetId] }),
  });
}

export {
  useCreateEvent,
  useDeleteEvent,
  useEvents,
  useReorderEvents,
  useUpdateEvent,
};
