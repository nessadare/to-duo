import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SandboxView } from "./SandboxView";

let dragSnapshot = {
  isDragging: false,
  dragType: null,
};

vi.mock("@/stores/uiStore", () => ({
  useUiStore: (selector) =>
    selector({
      isSandboxOpen: true,
      setIsSandboxOpen: vi.fn(),
    }),
}));

vi.mock("@/contexts/DragContext", () => ({
  useDragContext: () => ({
    isDragging: dragSnapshot.isDragging,
    dragType: dragSnapshot.dragType,
    startDrag: vi.fn((type) => {
      dragSnapshot = { isDragging: true, dragType: type };
    }),
    endDrag: vi.fn(() => {
      dragSnapshot = { isDragging: false, dragType: null };
    }),
  }),
}));

describe("SandboxView add-item", () => {
  it("hides drawer during sandbox drag and restores it on drag end", () => {
    dragSnapshot = { isDragging: false, dragType: null };

    const { rerender } = render(
      <SandboxView
        items={[{ id: "drag-1", type: "task", text: "Drag me", data: null }]}
        onAddItem={vi.fn()}
        onRemoveItem={vi.fn()}
      />,
    );

    const drawer = screen.getByTestId("sandbox-drawer");
    expect(drawer).toHaveAttribute("data-drag-hidden", "false");

    const item = screen.getByText("Drag me").closest("div[draggable='true']");
    const dataTransfer = {
      effectAllowed: "",
      setData: vi.fn(),
      setDragImage: vi.fn(),
    };

    fireEvent.dragStart(item, { dataTransfer });
    rerender(
      <SandboxView
        items={[{ id: "drag-1", type: "task", text: "Drag me", data: null }]}
        onAddItem={vi.fn()}
        onRemoveItem={vi.fn()}
      />,
    );
    expect(screen.getByTestId("sandbox-drawer")).toHaveAttribute(
      "data-drag-hidden",
      "true",
    );

    fireEvent.dragEnd(item, { dataTransfer });
    rerender(
      <SandboxView
        items={[{ id: "drag-1", type: "task", text: "Drag me", data: null }]}
        onAddItem={vi.fn()}
        onRemoveItem={vi.fn()}
      />,
    );
    expect(screen.getByTestId("sandbox-drawer")).toHaveAttribute(
      "data-drag-hidden",
      "false",
    );
  });

  it("shows an inline error for empty quick task submission", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /add sandbox item quickly/i }),
    );

    expect(
      await screen.findByText("Please enter a task description"),
    ).toBeInTheDocument();
    expect(onAddItem).not.toHaveBeenCalled();
  });

  it("submitting a valid quick task clears the field and any existing error", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /add sandbox item quickly/i }),
    );
    expect(
      await screen.findByText("Please enter a task description"),
    ).toBeInTheDocument();

    const quickInput = screen.getByLabelText(/quick add sandbox item/i);
    fireEvent.change(quickInput, {
      target: { value: "Buy milk" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /add sandbox item quickly/i }),
    );

    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledWith(
        expect.objectContaining({ type: "task", text: "Buy milk" }),
      );
    });
    await waitFor(() => {
      expect(screen.queryByText("Please enter a task description")).toBeNull();
    });
    expect(quickInput).toHaveValue("");
  });

  it("shows invalid URL error in detailed mode", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /switch to detailed sandbox mode/i }),
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: /sandbox item type/i }),
      {
        target: { value: "link" },
      },
    );
    fireEvent.change(screen.getByLabelText(/link url/i), {
      target: { value: "not-a-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add sandbox item/i }));

    expect(
      await screen.findByText("Please enter a valid URL"),
    ).toBeInTheDocument();
    expect(onAddItem).not.toHaveBeenCalled();
  });

  it("submits quick task", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.change(
      screen.getByPlaceholderText(/paste link or type a task/i),
      {
        target: { value: "Buy milk" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /add sandbox item quickly/i }),
    );

    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledWith(
        expect.objectContaining({ type: "task", text: "Buy milk" }),
      );
    });
  });

  it("detects quick link", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.change(
      screen.getByPlaceholderText(/paste link or type a task/i),
      {
        target: { value: "https://example.com" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /add sandbox item quickly/i }),
    );

    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledWith(
        expect.objectContaining({ type: "link", text: "https://example.com" }),
      );
    });
  });

  it("submits detailed note", async () => {
    const onAddItem = vi.fn().mockResolvedValue(undefined);

    render(
      <SandboxView items={[]} onAddItem={onAddItem} onRemoveItem={vi.fn()} />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /switch to detailed sandbox mode/i }),
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: /sandbox item type/i }),
      {
        target: { value: "note" },
      },
    );
    fireEvent.change(screen.getByPlaceholderText(/note content/i), {
      target: { value: "Meeting summary" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add sandbox item/i }));

    await waitFor(() => {
      expect(onAddItem).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "note",
          text: "Meeting summary",
          data: expect.objectContaining({ content: "Meeting summary" }),
        }),
      );
    });
  });

  it("removes item by id", () => {
    const onRemoveItem = vi.fn();

    render(
      <SandboxView
        items={[{ id: "a1", type: "task", text: "Do it", data: null }]}
        onAddItem={vi.fn()}
        onRemoveItem={onRemoveItem}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /remove sandbox item do it/i }),
    );

    expect(onRemoveItem).toHaveBeenCalledWith("a1");
  });
});
