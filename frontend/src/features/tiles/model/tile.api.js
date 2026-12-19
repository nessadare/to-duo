import { apiGet, apiPost, apiPut, apiDelete } from "../../../shared/lib/api.client";

async function fetchTiles() {
  return apiGet("/tiles");
}

async function fetchTile(tileId) {
  return apiGet(`/tiles/${tileId}`);
}

async function createTile(tile) {
  return apiPost("/tiles", tile);
}

async function updateTile(tileId, updates) {
  return apiPut(`/tiles/${tileId}`, updates);
}

async function deleteTile(tileId) {
  return apiDelete(`/tiles/${tileId}`);
}

export { fetchTiles, fetchTile, createTile, updateTile, deleteTile };
