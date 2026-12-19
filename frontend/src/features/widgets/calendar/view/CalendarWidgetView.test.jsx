import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CalendarWidgetView } from "./CalendarWidgetView";

vi.mock("../viewmodel/useCalendarWidgetViewModel", () => ({
  useCalendarWidgetViewModel: vi.fn(),
}));

import { useCalendarWidgetViewModel } from "../viewmodel/useCalendarWidgetViewModel";

const WIDGET = { id: "w1", type: "calendar", title: "Calendar" };

function mockViewModel(overrides = {}) {
  const defaults = {
    events: [],
    isLoading: false,
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
  };
  const vm = { ...defaults, ...overrides };
  useCalendarWidgetViewModel.mockReturnValue(vm);
  return vm;
}

const EVENTS = [
  {
    id: "e1",
    title: "Standup",
    startAt: "2026-07-17T09:00:00Z",
    endAt: "2026-07-17T09:30:00Z",
    color: "#e05252",
    location: "Room A",
    order: 0,
  },
  {
    id: "e2",
    title: "Lunch",
    startAt: "2026-07-17T12:00:00Z",
    endAt: "2026-07-17T13:00:00Z",
    color: null,
    location: null,
    order: 1,
  },
];

describe("CalendarWidgetView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders events with title and location", async () => {
    mockViewModel({ events: EVENTS });
    render(<CalendarWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.getByLabelText("Previous month")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "List" }));

    expect(screen.getByText("Standup")).toBeInTheDocument();
    expect(screen.getByText("Room A")).toBeInTheDocument();
    expect(screen.getByText("Lunch")).toBeInTheDocument();
  });

  it("toggles between list and month calendar views", async () => {
    mockViewModel({ events: EVENTS });
    const user = userEvent.setup();
    render(<CalendarWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.getByLabelText("Previous month")).toBeInTheDocument();
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "List" }));

    expect(screen.getByText("Standup")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Month" }));

    expect(screen.getByLabelText("Previous month")).toBeInTheDocument();
  });

  it("calls createEvent with start and end when form is submitted", async () => {
    const vm = mockViewModel();
    const user = userEvent.setup();
    render(<CalendarWidgetView widget={WIDGET} readOnly={false} />);

    await user.type(screen.getByPlaceholderText("Event title…"), "Meeting");
    const [startInput, endInput] = screen.getAllByRole("textbox").length
      ? []
      : [
          screen.getByLabelText("Start date and time"),
          screen.getByLabelText("End date and time"),
        ];

    await user.type(
      screen.getByLabelText("Start date and time"),
      "2026-07-20T10:00",
    );
    await user.type(
      screen.getByLabelText("End date and time"),
      "2026-07-20T11:00",
    );
    await user.click(screen.getByText("Add event"));

    expect(vm.createEvent).toHaveBeenCalledWith({
      title: "Meeting",
      startAt: expect.any(String),
      endAt: expect.any(String),
    });
  });

  it("calls deleteEvent when delete button is clicked", async () => {
    const vm = mockViewModel({ events: EVENTS });
    const user = userEvent.setup();
    render(<CalendarWidgetView widget={WIDGET} readOnly={false} />);

    await user.click(screen.getByRole("button", { name: "List" }));

    await user.click(screen.getByLabelText('Delete event "Standup"'));
    expect(vm.deleteEvent).toHaveBeenCalledWith("e1");
  });

  it("hides add form when readOnly", () => {
    mockViewModel({ events: EVENTS });
    render(<CalendarWidgetView widget={WIDGET} readOnly={true} />);

    expect(
      screen.queryByPlaceholderText("Event title…"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Add event")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Delete event "Standup"'),
    ).not.toBeInTheDocument();
  });
});
