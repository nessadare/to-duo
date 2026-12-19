import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskWidgetView } from "./TaskWidgetView";

vi.mock("../viewmodel/useTaskWidgetViewModel", () => ({
  useTaskWidgetViewModel: vi.fn(),
}));

import { useTaskWidgetViewModel } from "../viewmodel/useTaskWidgetViewModel";

const WIDGET = { id: "w1", type: "task", title: "Tasks" };

function mockViewModel(overrides = {}) {
  const defaults = {
    tasks: [],
    progress: { done: 0, total: 0, percent: 0 },
    isLoading: false,
    createTask: vi.fn(),
    toggleDone: vi.fn(),
    cyclePriority: vi.fn(),
    cycleRecurrence: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    setTaskOrder: vi.fn(),
    persistReorder: vi.fn(),
    clearCompleted: vi.fn(),
    createSubtask: vi.fn(),
    toggleSubtaskDone: vi.fn(),
    deleteSubtask: vi.fn(),
  };
  const vm = { ...defaults, ...overrides };
  useTaskWidgetViewModel.mockReturnValue(vm);
  return vm;
}

const TASKS = [
  {
    id: "t1",
    text: "Buy groceries",
    done: false,
    priority: null,
    dueDate: null,
    recurrence: null,
    order: 0,
    subtasks: [],
  },
  {
    id: "t2",
    text: "Write tests",
    done: true,
    priority: "high",
    dueDate: null,
    recurrence: null,
    order: 1,
    subtasks: [{ id: "s1", text: "Unit tests", done: false, order: 0 }],
  },
];

describe("TaskWidgetView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows 'Add a task' input when readOnly is false", () => {
    mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.getByPlaceholderText("Add a task…")).toBeInTheDocument();
  });

  it("calls createTask when a task is added", async () => {
    const vm = mockViewModel();
    const user = userEvent.setup();
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const input = screen.getByPlaceholderText("Add a task…");
    await user.type(input, "New task{Enter}");

    expect(vm.createTask).toHaveBeenCalledWith({
      text: "New task",
      today: false,
    });
  });

  it("calls toggleDone when a checkbox is clicked", async () => {
    const vm = mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    const user = userEvent.setup();
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const checkbox = screen.getByLabelText('Mark "Buy groceries" as complete');
    await user.click(checkbox);

    expect(vm.toggleDone).toHaveBeenCalledWith("t1", false);
  });

  it("calls cyclePriority when a priority badge is clicked", async () => {
    const vm = mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    const user = userEvent.setup();
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const badge = screen.getByLabelText("Priority: high");
    await user.click(badge);

    expect(vm.cyclePriority).toHaveBeenCalledWith("t2", "high");
  });

  it("always shows the recurrence control, even when no recurrence is set", () => {
    const vm = mockViewModel({
      tasks: [TASKS[0]],
      progress: { done: 0, total: 1, percent: 0 },
    });
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    expect(screen.getByLabelText("Recurrence: none")).toBeInTheDocument();
  });

  it("calls cycleRecurrence when recurrence badge is clicked", async () => {
    const vm = mockViewModel({
      tasks: [
        {
          ...TASKS[0],
          recurrence: "daily",
        },
      ],
      progress: { done: 0, total: 1, percent: 0 },
    });
    const user = userEvent.setup();
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const recurrenceBtn = screen.getByLabelText("Recurrence: daily");
    await user.click(recurrenceBtn);

    expect(vm.cycleRecurrence).toHaveBeenCalledWith("t1", "daily");
  });

  it("calls updateTask when due date is changed for an existing task", () => {
    const vm = mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    const { container } = render(
      <TaskWidgetView widget={WIDGET} readOnly={false} />,
    );

    const dateInputs = container.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "2026-08-20" } });

    expect(vm.updateTask).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ dueDate: expect.any(String) }),
    );
  });

  it("shows subtask input when expand is clicked and calls createSubtask on submit", async () => {
    const vm = mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    const user = userEvent.setup();
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const expandButtons = screen.getAllByLabelText("Expand subtasks");
    await user.click(expandButtons[0]);

    const subtaskInput = screen.getByPlaceholderText("Add a subtask…");
    expect(subtaskInput).toBeInTheDocument();

    await user.type(subtaskInput, "New subtask{Enter}");
    expect(vm.createSubtask).toHaveBeenCalledWith("t1", "New subtask");
  });

  it("hides add-task input and keeps checkboxes interactive when readOnly is true", () => {
    mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    render(<TaskWidgetView widget={WIDGET} readOnly={true} />);

    expect(
      screen.queryByPlaceholderText("Add a task…"),
    ).not.toBeInTheDocument();

    const checkbox = screen.getByLabelText('Mark "Buy groceries" as complete');
    expect(checkbox).not.toBeDisabled();
  });

  it("renders progress bar reflecting done/total ratio", () => {
    mockViewModel({
      tasks: TASKS,
      progress: { done: 1, total: 2, percent: 50 },
    });
    render(<TaskWidgetView widget={WIDGET} readOnly={false} />);

    const fill = screen.getByTestId("progress-fill");
    expect(fill.style.width).toBe("50%");
  });
});
