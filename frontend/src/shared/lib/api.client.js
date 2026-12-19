const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
const TOKEN_KEY = "tout-token";

class ApiError extends Error {
  constructor(error, status) {
    super(error?.message || "API request failed");
    this.name = "ApiError";
    this.code = error?.code || "UNKNOWN_ERROR";
    this.details = error?.details || null;
    this.status = status;
  }
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function handleUnauthorized() {
  if (!getToken()) return;
  localStorage.removeItem(TOKEN_KEY);
  window.location.assign("/login");
}

async function request(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    if (response.status === 401) handleUnauthorized();
    throw new ApiError(data?.error, response.status);
  }

  return data;
}

const apiGet = (path) => request("GET", path);
const apiPost = (path, body) => request("POST", path, body);
const apiPut = (path, body) => request("PUT", path, body);
const apiDelete = (path) => request("DELETE", path);

export { API_BASE_URL, TOKEN_KEY, ApiError, apiGet, apiPost, apiPut, apiDelete };
