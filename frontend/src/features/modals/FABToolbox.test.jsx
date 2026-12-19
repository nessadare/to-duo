import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FABToolbox } from "./FABToolbox";

const startDragMock = vi.fn();
const endDragMock = vi.fn();

vi.mock("@/contexts/DragContext", () => ({
  useDragContext: () => ({
    startDrag: startDragMock,
    endDrag: endDragMock,
  }),
}));

describe("FABToolbox", () => {
  it("toggles menu visibility", async () => {
    const user = userEvent.setup();
    render(<FABToolbox onCreateBlankTile={vi.fn()} />);

    expect(screen.getByText("Add a widget")).toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: "Open toolbox" });
    await user.click(toggle);

    expect(
      screen.getByRole("button", { name: "Close toolbox" }),
    ).toBeInTheDocument();
  });

  it("sets expected dataTransfer payload on drag start", () => {
    render(<FABToolbox onCreateBlankTile={vi.fn()} />);

    const item = screen.getByText("Task List").closest('[draggable="true"]');
    expect(item).toBeTruthy();

    const setData = vi.fn();
    const setDragImage = vi.fn();
    const dataTransfer = {
      effectAllowed: "",
      setData,
      setDragImage,
    };

    fireEvent.dragStart(item, { dataTransfer });

    expect(setData).toHaveBeenCalledWith("widget-type", "task");
    expect(setData).toHaveBeenCalledWith("text/plain", "task");
    expect(startDragMock).toHaveBeenCalledWith("widget", "task");
  });
});
