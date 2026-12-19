import { apiGet, apiPut } from "../../../../shared/lib/api.client";

async function fetchNote(widgetId) {
  return apiGet(`/widgets/${widgetId}/note`);
}

async function upsertNote(widgetId, data) {
  return apiPut(`/widgets/${widgetId}/note`, data);
}

export { fetchNote, upsertNote };
