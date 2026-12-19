import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WidgetBadge } from "./WidgetBadge";

describe("WidgetBadge", () => {
  it("keeps single-click behavior and calls onClick", async () => {
    vi.useFakeTimers();
    const onClick = vi.fn();

    render(
      <WidgetBadge
        type="task"
        title="Task List"
        widgetId="w1"
        onClick={onClick}
      />,
    );

    fireEvent.click(screen.getByText("Task List"));
    vi.advanceTimersByTime(200);

    expect(onClick).toHaveBeenCalledWith("w1");
    vi.useRealTimers();
  });

  it("enters inline edit on double-click and saves on Enter", async () => {
    const onUpdateWidget = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(
      <WidgetBadge
        type="task"
        title="Old Title"
        widgetId="w1"
        onClick={vi.fn()}
        onUpdateWidget={onUpdateWidget}
      />,
    );

    await user.dblClick(screen.getByText("Old Title"));

    const input = screen.getByDisplayValue("Old Title");
    await user.clear(input);
    await user.type(input, "New Title");
    await user.keyboard("{Enter}");

    expect(onUpdateWidget).toHaveBeenCalledWith("w1", { title: "New Title" });
  });

  it("cancels inline edit on Escape", async () => {
    const onUpdateWidget = vi.fn();
    const user = userEvent.setup();

    render(
      <WidgetBadge
        type="task"
        title="Stable Title"
        widgetId="w1"
        onUpdateWidget={onUpdateWidget}
      />,
    );

    await user.dblClick(screen.getByText("Stable Title"));
    const input = screen.getByDisplayValue("Stable Title");
    await user.clear(input);
    await user.type(input, "Temp");
    await user.keyboard("{Escape}");

    expect(onUpdateWidget).not.toHaveBeenCalled();
    expect(screen.getByText("Stable Title")).toBeInTheDocument();
  });
});
