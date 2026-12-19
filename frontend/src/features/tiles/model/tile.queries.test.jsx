import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTiles } from "./tile.queries";
import { apiGet } from "../../../shared/lib/api.client";

vi.mock("../../../shared/lib/api.client", () => ({
  apiGet: vi.fn(),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useTiles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the tiles list via GET /tiles", async () => {
    apiGet.mockResolvedValue({ tiles: [] });

    const { result } = renderHook(() => useTiles(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiGet).toHaveBeenCalledWith("/tiles");
    expect(result.current.data).toEqual({ tiles: [] });
  });
});
