function normalizeCalendarEvent(event) {
  return {
    allDay: false,
    ...event,
  };
}

export { normalizeCalendarEvent };
