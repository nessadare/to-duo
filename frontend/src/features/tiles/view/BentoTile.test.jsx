import { simulateSandboxDrop } from "@/testUtils/dragDrop";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("./WidgetRenderer", () => ({
  WidgetRenderer: ({ widget, readOnly }) => (
    <div data-testid={`widget-${widget.id}`} data-readonly={String(readOnly)}>
      {widget.type}
    </div>
  ),
}));

import { BentoTile } from "./BentoTile";

const TILE_WITH_WIDGETS = {
  id: "t1",
  title: "Study",
  color: "#333",
  emoji: null,
  widgets: [{ id: "w1", type: "task", title: "Tasks" }],
};

const TILE_WITH_TAGS = {
  ...TILE_WITH_WIDGETS,
  emoji: "✦",
  tags: ["focus", "deep work"],
  pinned: true,
};

const EXPANDED_RECT = {
  left: 32,
  top: 0,
  width: 220,
  height: 270,
  collapsed: false,
};

const COLLAPSED_RECT = {
  left: 32,
  top: 580,
  width: 220,
  height: 48,
  collapsed: true,
};

describe("BentoTile", () => {
  it("shows widget content area when expanded and keeps widgets readOnly", () => {
    render(
      <BentoTile
        tile={TILE_WITH_WIDGETS}
        rect={EXPANDED_RECT}
        onExpand={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("Study")).toBeInTheDocument();
    expect(screen.getByTestId("tile-content-t1")).toBeInTheDocument();
    expect(screen.getByTestId("widget-w1")).toHaveAttribute(
      "data-readonly",
      "true",
    );
  });

  it("hides widget content area when collapsed (readOnly=true)", () => {
    render(
      <BentoTile
        tile={{ ...TILE_WITH_WIDGETS, tags: ["focus", "deep work", "study"] }}
        rect={COLLAPSED_RECT}
        onExpand={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("Tasks")).toBeInTheDocument();
    expect(screen.getByText("focus")).toBeInTheDocument();
    expect(screen.getByText("deep work")).toBeInTheDocument();
    expect(screen.getByText("+1")).toBeInTheDocument();
    expect(screen.queryByText("◈")).not.toBeInTheDocument();
    expect(screen.queryByTestId("widget-w1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("tile-content-t1")).not.toBeInTheDocument();
  });

  it("uses widget label fallback when collapsed widget title is empty", () => {
    render(
      <BentoTile
        tile={{
          ...TILE_WITH_WIDGETS,
          title: "",
          tags: ["focus"],
          widgets: [{ id: "w1", type: "task", title: "" }],
        }}
        rect={COLLAPSED_RECT}
        onExpand={vi.fn()}
      />,
    );

    expect(screen.getByText("Task List")).toBeInTheDocument();
    expect(screen.getByText("focus")).toBeInTheDocument();
  });

  it("renders the compact header details for expanded tiles", () => {
    render(
      <BentoTile
        tile={TILE_WITH_TAGS}
        rect={EXPANDED_RECT}
        onExpand={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("✦")).toBeInTheDocument();
    expect(screen.getByText("focus")).toBeInTheDocument();
    expect(screen.getByText("deep work")).toBeInTheDocument();
  });

  it("calls onDropItem when a sandbox item is dropped onto the tile", async () => {
    const onDropItem = vi.fn();

    render(
      <BentoTile
        tile={TILE_WITH_WIDGETS}
        rect={EXPANDED_RECT}
        onExpand={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onDropItem={onDropItem}
      />,
    );

    const tile = screen.getByTestId("tile-t1");
    const payload = { id: "sandbox-1", type: "task", text: "Review notes" };

    // Use test helper to simulate sandbox drop with consistent dataTransfer
    await simulateSandboxDrop(tile, payload);

    expect(onDropItem).toHaveBeenCalledWith(payload, "t1", undefined);
  });

  it("shows picker when multiple matching widgets exist and selection calls onDropItem with preferredWidgetId", async () => {
    const onDropItem = vi.fn();

    const tile = {
      id: "t2",
      title: "Resources",
      widgets: [
        { id: "r1", type: "resource", title: "Links" },
        { id: "r2", type: "resource", title: "Reading" },
      ],
    };

    render(
      <BentoTile
        tile={tile}
        rect={EXPANDED_RECT}
        onExpand={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
        onDropItem={onDropItem}
      />,
    );

    const bento = screen.getByTestId("tile-t2");
    const payload = { id: "sandbox-10", type: "link", text: "Docs" };

    await simulateSandboxDrop(bento, payload);

    // picker should appear with both widget titles
    expect(await screen.findByText("Select target widget")).toBeInTheDocument();
    const pickerEl = document.querySelector("[data-picker]");
    expect(pickerEl).toBeTruthy();
    const { getByText: getByTextWithin } = within(pickerEl);
    expect(getByTextWithin("Links")).toBeInTheDocument();
    expect(getByTextWithin("Reading")).toBeInTheDocument();

    await userEvent.click(getByTextWithin("Reading"));

    expect(onDropItem).toHaveBeenCalledWith(payload, "t2", {
      preferredWidgetId: "r2",
    });
  });
});
