import { apiGet, apiPost, apiPut, apiDelete } from "../../../../shared/lib/api.client";

async function fetchResources(widgetId) {
  return apiGet(`/widgets/${widgetId}/resources`);
}

async function createResource(widgetId, resource) {
  return apiPost(`/widgets/${widgetId}/resources`, resource);
}

async function updateResource(resourceId, updates) {
  return apiPut(`/resources/${resourceId}`, updates);
}

async function deleteResource(resourceId) {
  return apiDelete(`/resources/${resourceId}`);
}

async function reorderResources(widgetId, resourceItemIds) {
  return apiPost(`/widgets/${widgetId}/resources/reorder`, { resourceItemIds });
}

export { fetchResources, createResource, updateResource, deleteResource, reorderResources };
