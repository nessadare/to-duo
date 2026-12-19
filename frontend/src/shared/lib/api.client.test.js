import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiGet, ApiError, TOKEN_KEY } from "./api.client";

function mockFetchResponse({ ok, status, body }) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    text: () => Promise.resolve(body === undefined ? "" : JSON.stringify(body)),
  });
}

describe("api.client", () => {
  const originalLocation = window.location;
  let assignMock;

  beforeEach(() => {
    localStorage.clear();
    assignMock = vi.fn();
    delete window.location;
    window.location = { ...originalLocation, assign: assignMock };
  });

  afterEach(() => {
    window.location = originalLocation;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("attaches the bearer token from localStorage when present", async () => {
    localStorage.setItem(TOKEN_KEY, "test-token");
    const fetchMock = mockFetchResponse({ ok: true, status: 200, body: { tiles: [] } });
    vi.stubGlobal("fetch", fetchMock);

    await apiGet("/tiles");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/tiles"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer test-token" }),
      }),
    );
  });

  it("clears the stored token and redirects to /login on a 401 response", async () => {
    localStorage.setItem(TOKEN_KEY, "expired-token");
    const fetchMock = mockFetchResponse({
      ok: false,
      status: 401,
      body: { error: { code: "TOKEN_EXPIRED", message: "Token expired" } },
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiGet("/tiles")).rejects.toThrow(ApiError);

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(assignMock).toHaveBeenCalledWith("/login");
  });

  it("throws an ApiError carrying the server's error code and message on non-401 failures", async () => {
    const fetchMock = mockFetchResponse({
      ok: false,
      status: 400,
      body: { error: { code: "VALIDATION_ERROR", message: "Invalid input" } },
    });
    vi.stubGlobal("fetch", fetchMock);

    const error = await apiGet("/tiles").catch((thrown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe("Invalid input");
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("returns the parsed response body on success", async () => {
    const fetchMock = mockFetchResponse({ ok: true, status: 200, body: { tiles: [{ id: "1" }] } });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiGet("/tiles")).resolves.toEqual({ tiles: [{ id: "1" }] });
  });
});
