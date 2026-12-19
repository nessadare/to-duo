import { useUiStore } from "@/stores/uiStore";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTilesViewModel } from "./useTilesViewModel";

vi.mock("../model/tile.queries", () => ({
  useTiles: vi.fn(),
  useCreateTile: () => ({ mutateAsync: vi.fn() }),
  useUpdateTile: () => ({ mutateAsync: vi.fn() }),
  useDeleteTile: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("../../widgets/model/widget.queries", () => ({
  useCreateWidget: () => ({ mutateAsync: vi.fn() }),
  useUpdateWidget: () => ({ mutateAsync: vi.fn() }),
}));

import { useTiles } from "../model/tile.queries";

const MOCK_TILES = [
  {
    id: "1",
    title: "Study",
    w: 1,
    h: 1,
    order: 0,
    pinned: false,
    tags: ["study"],
  },
  {
    id: "2",
    title: "Work",
    w: 1,
    h: 1,
    order: 1,
    pinned: false,
    tags: ["work"],
  },
];

describe("useTilesViewModel", () => {
  let latestVm;

  function TestHarness() {
    latestVm = useTilesViewModel();
    return (
      <div ref={latestVm.containerRef}>
        <span data-testid="layout-size">{latestVm.layout.size}</span>
      </div>
    );
  }

  function renderViewModel(tiles = MOCK_TILES) {
    useTiles.mockReturnValue({
      data: { tiles },
      isLoading: false,
      error: null,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    return render(
      <QueryClientProvider client={queryClient}>
        <TestHarness />
      </QueryClientProvider>,
    );
  }

  beforeEach(() => {
    latestVm = null;
    useUiStore.setState({ activeLens: [], expandedTileId: null });

    window.ResizeObserver = class {
      constructor(cb) {
        this._cb = cb;
      }
      observe() {
        setTimeout(() => this._cb([{ contentRect: { width: 1000 } }]), 0);
      }
      unobserve() {}
      disconnect() {}
    };
  });

  it("computes layout for all tiles when activeLens is empty", async () => {
    const { getByTestId } = renderViewModel();

    await waitFor(() => {
      expect(getByTestId("layout-size").textContent).not.toBe("0");
    });

    expect(latestVm.layout.get("1")).toBeDefined();
    expect(latestVm.layout.get("1").collapsed).toBe(false);
    expect(latestVm.layout.get("2")).toBeDefined();
    expect(latestVm.layout.get("2").collapsed).toBe(false);
    expect(latestVm.layout.get("add_tile")).toBeDefined();
  });

  it("collapses non-matching tiles when activeLens is set", async () => {
    useUiStore.setState({ activeLens: ["study"] });
    const { getByTestId } = renderViewModel();

    await waitFor(() => {
      expect(getByTestId("layout-size").textContent).not.toBe("0");
    });

    expect(latestVm.layout.get("1").collapsed).toBe(false);
    expect(latestVm.layout.get("2").collapsed).toBe(true);
  });

  it("returns empty layout when container has no width", () => {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    renderViewModel();
    expect(latestVm.layout.size).toBe(0);
  });
});
