import { apiDelete, apiGet, apiPost } from "@/shared/lib/api.client";

async function fetchSandboxItems() {
  return apiGet("/sandbox");
}

async function createSandboxItem(payload) {
  return apiPost("/sandbox", payload);
}

async function deleteSandboxItem(itemId) {
  return apiDelete(`/sandbox/${itemId}`);
}

export { createSandboxItem, deleteSandboxItem, fetchSandboxItems };
