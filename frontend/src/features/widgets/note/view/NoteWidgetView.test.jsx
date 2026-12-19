import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NoteWidgetView } from "./NoteWidgetView";

vi.mock("../viewmodel/useNoteWidgetViewModel", () => ({
  useNoteWidgetViewModel: vi.fn(),
}));

import { useNoteWidgetViewModel } from "../viewmodel/useNoteWidgetViewModel";

const WIDGET = { id: "w1", type: "note", title: "Notes" };

function mockViewModel(overrides = {}) {
  const defaults = {
    note: null,
    isLoading: false,
    saveNote: vi.fn(),
  };
  const vm = { ...defaults, ...overrides };
  useNoteWidgetViewModel.mockReturnValue(vm);
  return vm;
}

describe("NoteWidgetView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Provide a simple mock for ResizeObserver to avoid real async handles
    global.ResizeObserver = class {
      constructor(callback) {
        this.callback = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    // Ensure localStorage is clean between tests
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    try {
      vi.clearAllTimers();
    } catch (e) {}
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.restoreAllMocks();
    // remove our global mock
    try {
      delete global.ResizeObserver;
    } catch (e) {}
    localStorage.clear();
  });

  it("shows title and content inputs when not readOnly", () => {
    mockViewModel();
    render(<NoteWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.getByPlaceholderText("Note title…")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Write in Markdown…"),
    ).toBeInTheDocument();
  });

  it("calls saveNote after typing content (debounced)", async () => {
    const vm = mockViewModel();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<NoteWidgetView widget={WIDGET} readOnly={false} />);

    const textarea = screen.getByPlaceholderText("Write in Markdown…");
    await user.type(textarea, "Hello");

    vi.advanceTimersByTime(600);

    expect(vm.saveNote).toHaveBeenCalled();
    const lastCall =
      vm.saveNote.mock.calls[vm.saveNote.mock.calls.length - 1][0];
    expect(lastCall.content).toBe("Hello");
  });

  it("does not render markdown preview block in editable mode", () => {
    mockViewModel({
      note: { title: "My Note", content: "**bold text**" },
    });
    render(<NoteWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.queryByTestId("note-rendered")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("**bold text**")).toBeInTheDocument();
  });

  it("shows truncated preview and hides inputs when readOnly", () => {
    mockViewModel({
      note: { title: "My Note", content: "Some content" },
    });
    render(<NoteWidgetView widget={WIDGET} readOnly={true} />);

    expect(screen.getByText("My Note")).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Note title…"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Write in Markdown…"),
    ).not.toBeInTheDocument();
  });

  it("shows 'Empty note' when readOnly and no content", () => {
    mockViewModel({ note: null });
    render(<NoteWidgetView widget={WIDGET} readOnly={true} />);

    expect(screen.getByText("Empty note")).toBeInTheDocument();
  });

  it("restores stored height on mount when expanded", async () => {
    mockViewModel();
    const widget = { ...WIDGET, customHeight: 380 };

    render(
      <NoteWidgetView widget={widget} readOnly={false} isExpanded={true} />,
    );

    const textarea = screen.getByPlaceholderText("Write in Markdown…");

    await waitFor(() => {
      expect(textarea.style.height).toBe("380px");
    });
  });

  it("does not apply stored height when collapsed", async () => {
    mockViewModel();
    const widget = { ...WIDGET, customHeight: 380 };

    render(
      <NoteWidgetView widget={widget} readOnly={false} isExpanded={false} />,
    );

    const textarea = screen.getByPlaceholderText("Write in Markdown…");

    await waitFor(() => {
      expect(textarea.style.height).not.toBe("380px");
    });
  });

  it("persists height when pointer is released on window after resize", async () => {
    mockViewModel();
    const widget = { ...WIDGET };
    const onUpdateWidgetData = vi.fn().mockResolvedValue(undefined);

    render(
      <NoteWidgetView
        widget={widget}
        readOnly={false}
        isExpanded={true}
        onUpdateWidgetData={onUpdateWidgetData}
      />,
    );

    const textarea = screen.getByPlaceholderText("Write in Markdown…");

    // JSDOM doesn't allow setting offsetHeight directly; define getter
    Object.defineProperty(textarea, "offsetHeight", { get: () => 420 });

    fireEvent.pointerDown(textarea);
    fireEvent.pointerUp(window);

    await waitFor(() => {
      expect(onUpdateWidgetData).toHaveBeenCalledWith(widget.id, {
        customHeight: 420,
      });
    });
  });
});
