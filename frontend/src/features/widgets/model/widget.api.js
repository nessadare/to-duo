import { apiPost, apiPut } from "../../../shared/lib/api.client";

async function createWidget(tileId, widget) {
  return apiPost(`/tiles/${tileId}/widgets`, widget);
}

async function updateWidget(widgetId, updates) {
  return apiPut(`/widgets/${widgetId}`, updates);
}

export { createWidget, updateWidget };
