import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardView } from "./DashboardView";

vi.mock("../viewmodel/useTilesViewModel", () => ({
  useTilesViewModel: vi.fn(),
}));

vi.mock("../viewmodel/useSandboxDragDropViewModel", () => ({
  useSandboxDragDropViewModel: vi.fn(() => ({
    handleDropItem: vi.fn(),
    handleDragEnterTile: vi.fn(),
    handleDragLeaveTile: vi.fn(),
  })),
}));

vi.mock("../../sandbox/viewmodel/useSandboxViewModel", () => ({
  useSandboxViewModel: vi.fn(() => ({
    items: [],
    addItem: vi.fn(),
    removeItem: vi.fn(),
  })),
}));

vi.mock("../../widgets/model/widget.queries", () => ({
  useCreateWidget: vi.fn(() => ({
    mutateAsync: vi.fn(),
  })),
  useUpdateWidget: vi.fn(() => ({
    mutateAsync: vi.fn(),
  })),
}));

vi.mock("../../attention/useAttentionSummary", () => ({
  useAttentionSummary: vi.fn(() => ({
    taskCount: 0,
    eventCount: 0,
    items: [],
    tileMatches: new Map(),
  })),
}));

import { useTilesViewModel } from "../viewmodel/useTilesViewModel";
import { useSandboxViewModel } from "../../sandbox/viewmodel/useSandboxViewModel";

const TILES = [
  { id: "t1", title: "Study", color: "#333", emoji: null, widgets: [] },
  { id: "t2", title: "Work", color: "#444", emoji: null, widgets: [] },
];

const LAYOUT = new Map([
  ["t1", { left: 32, top: 0, width: 220, height: 270, collapsed: false }],
  ["t2", { left: 272, top: 0, width: 220, height: 270, collapsed: false }],
  [
    "add_tile",
    { left: 512, top: 0, width: 220, height: 270, collapsed: false },
  ],
  ["__height__", { height: 302 }],
]);

describe("DashboardView", () => {
  it("renders a floating sandbox trigger with the current item count", () => {
    useTilesViewModel.mockReturnValue({
      tiles: TILES,
      layout: LAYOUT,
      isLoading: false,
      error: null,
      containerRef: { current: null },
      activeLens: [],
      expandedTileId: null,
      setExpandedTileId: vi.fn(),
      createTile: vi.fn(),
      updateTile: vi.fn(),
      deleteTile: vi.fn(),
    });

    vi.mocked(useSandboxViewModel).mockReturnValue({
      items: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
      addItem: vi.fn(),
      removeItem: vi.fn(),
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardView />
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole("button", { name: /open sandbox drawer/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("renders a BentoTile per tile plus the add-tile card", () => {
    useTilesViewModel.mockReturnValue({
      tiles: TILES,
      layout: LAYOUT,
      isLoading: false,
      error: null,
      containerRef: { current: null },
      activeLens: [],
      expandedTileId: null,
      setExpandedTileId: vi.fn(),
      createTile: vi.fn(),
      updateTile: vi.fn(),
      deleteTile: vi.fn(),
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardView />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("tile-t1")).toBeInTheDocument();
    expect(screen.getByTestId("tile-t2")).toBeInTheDocument();
    expect(screen.getByTestId("add-tile-card")).toBeInTheDocument();
    expect(screen.getByText("Study")).toBeInTheDocument();
    expect(screen.getByText("Work")).toBeInTheDocument();
    expect(screen.getByText(/new tile/i)).toBeInTheDocument();
  });

  it("shows loading state", () => {
    useTilesViewModel.mockReturnValue({
      tiles: [],
      layout: new Map(),
      isLoading: true,
      error: null,
      containerRef: { current: null },
      activeLens: [],
      expandedTileId: null,
      setExpandedTileId: vi.fn(),
      createTile: vi.fn(),
      updateTile: vi.fn(),
      deleteTile: vi.fn(),
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <DashboardView />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });
});
