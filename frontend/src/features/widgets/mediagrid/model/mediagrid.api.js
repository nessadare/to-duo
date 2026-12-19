import { apiGet, apiPost, apiPut, apiDelete } from "../../../../shared/lib/api.client";

async function fetchMediaItems(widgetId) {
  return apiGet(`/widgets/${widgetId}/media`);
}

async function createMediaItem(widgetId, item) {
  return apiPost(`/widgets/${widgetId}/media`, item);
}

async function updateMediaItem(mediaItemId, updates) {
  return apiPut(`/media/${mediaItemId}`, updates);
}

async function deleteMediaItem(mediaItemId) {
  return apiDelete(`/media/${mediaItemId}`);
}

async function reorderMediaItems(widgetId, mediaItemIds) {
  return apiPost(`/widgets/${widgetId}/media/reorder`, { mediaItemIds });
}

export { fetchMediaItems, createMediaItem, updateMediaItem, deleteMediaItem, reorderMediaItems };
