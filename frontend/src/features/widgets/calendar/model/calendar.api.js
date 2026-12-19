import { apiGet, apiPost, apiPut, apiDelete } from "../../../../shared/lib/api.client";

async function fetchEvents(widgetId) {
  return apiGet(`/widgets/${widgetId}/events`);
}

async function createEvent(widgetId, event) {
  return apiPost(`/widgets/${widgetId}/events`, event);
}

async function updateEvent(eventId, updates) {
  return apiPut(`/events/${eventId}`, updates);
}

async function deleteEvent(eventId) {
  return apiDelete(`/events/${eventId}`);
}

async function reorderEvents(widgetId, calendarEventIds) {
  return apiPost(`/widgets/${widgetId}/events/reorder`, { calendarEventIds });
}

export { fetchEvents, createEvent, updateEvent, deleteEvent, reorderEvents };
