import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../widgets/calendar/view/CalendarWidgetView", () => ({
  CalendarWidgetView: () => <div>calendar content</div>,
}));

vi.mock("../../widgets/mediagrid/view/MediaGridWidgetView", () => ({
  MediaGridWidgetView: () => <div>media content</div>,
}));

vi.mock("../../widgets/note/view/NoteWidgetView", () => ({
  NoteWidgetView: () => <div>note content</div>,
}));

vi.mock("../../widgets/resource/view/ResourceWidgetView", () => ({
  ResourceWidgetView: () => (
    <div>
      <input aria-label="Search resources" />
      <button type="button">Rating</button>
      <span>resource content</span>
    </div>
  ),
}));

vi.mock("../../widgets/task/view/TaskWidgetView", () => ({
  TaskWidgetView: () => <div>task content</div>,
}));

import { WidgetRenderer } from "./WidgetRenderer";

describe("WidgetRenderer", () => {
  it("stops bubbling from interactive controls", () => {
    const onParentClick = vi.fn();

    render(
      <div onClick={onParentClick}>
        <WidgetRenderer
          widget={{ id: "w1", type: "resource", title: "Links" }}
          readOnly={true}
        />
      </div>,
    );

    fireEvent.click(screen.getByLabelText("Search resources"));
    fireEvent.click(screen.getByRole("button", { name: "Rating" }));

    expect(onParentClick).not.toHaveBeenCalled();
  });

  it("allows non-interactive content clicks to bubble", () => {
    const onParentClick = vi.fn();

    render(
      <div onClick={onParentClick}>
        <WidgetRenderer
          widget={{ id: "w1", type: "resource", title: "Links" }}
          readOnly={true}
        />
      </div>,
    );

    fireEvent.click(screen.getByText("resource content"));

    expect(onParentClick).toHaveBeenCalledTimes(1);
  });
});
