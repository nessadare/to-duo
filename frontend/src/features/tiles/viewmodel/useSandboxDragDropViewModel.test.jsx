import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as apiClient from "@/shared/lib/api.client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as sandboxMerge from "../view/sandboxMerge";
import { useSandboxDragDropViewModel } from "./useSandboxDragDropViewModel";

import * as DragContextModule from "@/contexts/DragContext";
import * as UiStoreModule from "@/stores/uiStore";

function Harness({ tiles, item, tileId, opts }) {
  const vm = useSandboxDragDropViewModel({ tiles });

  return (
    <button
      data-testid="doDrop"
      onClick={() => vm.handleDropItem(item, tileId, opts)}
    >
      drop
    </button>
  );
}

describe("useSandboxDragDropViewModel", () => {
  let mockQueryClient;

  beforeEach(() => {
    mockQueryClient = new QueryClient();
    // spy on the query client instance methods we expect to be used
    vi.spyOn(mockQueryClient, "setQueryData").mockImplementation(() => {});
    vi.spyOn(mockQueryClient, "invalidateQueries").mockResolvedValue(undefined);

    // Provide minimal uiStore and drag context spies
    vi.spyOn(UiStoreModule, "useUiStore").mockImplementation((sel) =>
      sel({ setSandboxHighlightTileId: vi.fn() }),
    );
    vi.spyOn(DragContextModule, "useDragContext").mockReturnValue({
      setHotTileId: vi.fn(),
      endDrag: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a resource widget and posts resource, deletes sandbox item, and updates cache", async () => {
    const tiles = [{ id: "t2", widgets: [] }];
    const item = {
      id: "s1",
      type: "link",
      text: "Docs",
      data: { url: "https://" },
    };

    // build plan -> resource
    vi.spyOn(sandboxMerge, "buildSandboxMergePlan").mockReturnValue({
      targetType: "resource",
      title: "Links",
    });

    // apiPost for creating widget
    const createWidgetResp = {
      widget: { id: "w1", type: "resource", title: "Links" },
    };
    const apiPostSpy = vi
      .spyOn(apiClient, "apiPost")
      .mockImplementation((url, payload) => {
        if (url === "/tiles/t2/widgets")
          return Promise.resolve(createWidgetResp);
        if (url === "/widgets/w1/resources")
          return Promise.resolve({ resource: { id: "r1" } });
        return Promise.resolve({});
      });

    const apiDeleteSpy = vi.spyOn(apiClient, "apiDelete").mockResolvedValue({});

    render(
      <QueryClientProvider client={mockQueryClient}>
        <Harness tiles={tiles} item={item} tileId="t2" />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByTestId("doDrop"));

    expect(apiPostSpy).toHaveBeenCalledWith("/tiles/t2/widgets", {
      title: "Links",
      type: "resource",
    });
    // resource URL should resolve to a usable value (fallback to text when raw url invalid)
    expect(apiPostSpy).toHaveBeenCalledWith("/widgets/w1/resources", {
      url: item.text,
      title: item.text,
    });
    expect(apiDeleteSpy).toHaveBeenCalledWith("/sandbox/s1");
    expect(mockQueryClient.setQueryData).toHaveBeenCalled();
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalled();
  });

  it("uses preferredWidgetId when provided and does not create a new widget", async () => {
    const tiles = [
      { id: "t3", widgets: [{ id: "r2", type: "resource", title: "Reading" }] },
    ];
    const item = { id: "s2", type: "link", text: "Read" };

    vi.spyOn(sandboxMerge, "buildSandboxMergePlan").mockReturnValue({
      targetType: "resource",
    });

    const apiPostSpy = vi
      .spyOn(apiClient, "apiPost")
      .mockResolvedValue({ resource: { id: "res1" } });
    const apiDeleteSpy = vi.spyOn(apiClient, "apiDelete").mockResolvedValue({});

    render(
      <QueryClientProvider client={mockQueryClient}>
        <Harness
          tiles={tiles}
          item={item}
          tileId="t3"
          opts={{ preferredWidgetId: "r2" }}
        />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByTestId("doDrop"));

    // Should not create a new widget on /tiles/:id/widgets
    expect(apiPostSpy).toHaveBeenCalledWith("/widgets/r2/resources", {
      url: item.text,
      title: item.text,
    });
    expect(apiDeleteSpy).toHaveBeenCalledWith("/sandbox/s2");
  });

  it("always creates a new note widget and does not merge into existing note", async () => {
    const tiles = [
      { id: "t4", widgets: [{ id: "n1", type: "note", title: "Daily" }] },
    ];
    const item = { id: "s3", type: "note", text: "New note content" };

    vi.spyOn(sandboxMerge, "buildSandboxMergePlan").mockReturnValue({
      targetType: "note",
    });

    const createWidgetResp = {
      widget: { id: "w-note-1", type: "note", title: "Note" },
    };
    const apiPostSpy = vi
      .spyOn(apiClient, "apiPost")
      .mockImplementation((url, payload) => {
        if (url === "/tiles/t4/widgets")
          return Promise.resolve(createWidgetResp);
        return Promise.resolve({});
      });

    const apiPutSpy = vi
      .spyOn(apiClient, "apiPut")
      .mockResolvedValue({ note: { id: "note1" } });
    const apiDeleteSpy = vi.spyOn(apiClient, "apiDelete").mockResolvedValue({});

    render(
      <QueryClientProvider client={mockQueryClient}>
        <Harness
          tiles={tiles}
          item={item}
          tileId="t4"
          opts={{ preferredWidgetId: "n1" }}
        />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByTestId("doDrop"));

    // Should create a new widget for the note (fallback uses item.type when plan.title absent)
    expect(apiPostSpy).toHaveBeenCalledWith("/tiles/t4/widgets", {
      title: "note",
      type: "note",
    });
    // Then should PUT note content to the newly created widget
    expect(apiPutSpy).toHaveBeenCalledWith(
      "/widgets/w-note-1/note",
      expect.any(Object),
    );
    // Sandbox item removed
    expect(apiDeleteSpy).toHaveBeenCalledWith("/sandbox/s3");
  });

  const paramCases = [
    {
      name: "task",
      item: {
        id: "st1",
        type: "task",
        text: "Do thing",
        data: { text: "Do thing" },
      },
      targetType: "task",
      typeEndpoint: (wid) => `/widgets/${wid}/tasks`,
    },
    {
      name: "calendar",
      item: { id: "sc1", type: "calendar", text: "Event" },
      targetType: "calendar",
      typeEndpoint: (wid) => `/widgets/${wid}/events`,
    },
    {
      name: "mediagrid",
      item: { id: "sm1", type: "mediagrid", text: "Image" },
      targetType: "mediagrid",
      typeEndpoint: (wid) => `/widgets/${wid}/media`,
    },
  ];

  paramCases.forEach((c) => {
    it(`creates a new ${c.name} widget when planner returns no widget`, async () => {
      const tiles = [{ id: "tt1", widgets: [] }];

      vi.spyOn(sandboxMerge, "buildSandboxMergePlan").mockReturnValue({
        targetType: c.targetType,
        title: c.name,
      });

      const createWidgetResp = {
        widget: { id: `w-${c.name}-1`, type: c.targetType, title: c.name },
      };
      const apiPostSpy = vi
        .spyOn(apiClient, "apiPost")
        .mockImplementation((url, payload) => {
          if (url === "/tiles/tt1/widgets")
            return Promise.resolve(createWidgetResp);
          if (url === c.typeEndpoint(createWidgetResp.widget.id))
            return Promise.resolve({});
          return Promise.resolve({});
        });

      const apiDeleteSpy = vi
        .spyOn(apiClient, "apiDelete")
        .mockResolvedValue({});

      render(
        <QueryClientProvider client={mockQueryClient}>
          <Harness tiles={tiles} item={c.item} tileId="tt1" />
        </QueryClientProvider>,
      );

      await userEvent.click(screen.getByTestId("doDrop"));

      expect(apiPostSpy).toHaveBeenCalledWith("/tiles/tt1/widgets", {
        title: c.name,
        type: c.targetType,
      });
      expect(apiPostSpy).toHaveBeenCalledWith(
        c.typeEndpoint(createWidgetResp.widget.id),
        expect.any(Object),
      );
      expect(apiDeleteSpy).toHaveBeenCalledWith(`/sandbox/${c.item.id}`);
    });

    it(`uses preferredWidgetId for ${c.name} and does not create a new widget`, async () => {
      const existingWidgetId = `${c.name}-existing`;
      const tiles = [
        {
          id: "tt2",
          widgets: [
            { id: existingWidgetId, type: c.targetType, title: c.name },
          ],
        },
      ];
      const item = c.item;

      vi.spyOn(sandboxMerge, "buildSandboxMergePlan").mockReturnValue({
        targetType: c.targetType,
      });

      const apiPostSpy = vi.spyOn(apiClient, "apiPost").mockResolvedValue({});
      const apiDeleteSpy = vi
        .spyOn(apiClient, "apiDelete")
        .mockResolvedValue({});

      render(
        <QueryClientProvider client={mockQueryClient}>
          <Harness
            tiles={tiles}
            item={item}
            tileId="tt2"
            opts={{ preferredWidgetId: existingWidgetId }}
          />
        </QueryClientProvider>,
      );

      await userEvent.click(screen.getByTestId("doDrop"));

      // Should not call /tiles/:id/widgets to create
      expect(apiPostSpy).not.toHaveBeenCalledWith(
        "/tiles/tt2/widgets",
        expect.any(Object),
      );
      // Should call the type-specific endpoint on the preferred widget
      expect(apiPostSpy).toHaveBeenCalledWith(
        c.typeEndpoint(existingWidgetId),
        expect.any(Object),
      );
      expect(apiDeleteSpy).toHaveBeenCalledWith(`/sandbox/${item.id}`);
    });
  });
});
