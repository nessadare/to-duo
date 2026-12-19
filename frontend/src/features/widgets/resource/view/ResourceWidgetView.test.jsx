import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceWidgetView } from "./ResourceWidgetView";

vi.mock("../viewmodel/useResourceWidgetViewModel", () => ({
  useResourceWidgetViewModel: vi.fn(),
}));

import { useResourceWidgetViewModel } from "../viewmodel/useResourceWidgetViewModel";

const WIDGET = { id: "w1", type: "resource", title: "Links" };

function mockViewModel(overrides = {}) {
  const defaults = {
    resources: [],
    tags: [],
    displayedResources: [],
    isLoading: false,
    createResource: vi.fn(),
    setRating: vi.fn(),
    updateResource: vi.fn(),
    deleteResource: vi.fn(),
  };
  const vm = { ...defaults, ...overrides };
  useResourceWidgetViewModel.mockReturnValue(vm);
  return vm;
}

const RESOURCES = [
  {
    id: "r1",
    url: "https://example.com",
    title: "Example",
    tag: "docs",
    rating: null,
    order: 0,
  },
  {
    id: "r2",
    url: "https://docs.test",
    title: "Docs",
    tag: "guides",
    rating: 3,
    order: 1,
  },
];

describe("ResourceWidgetView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls createResource when add form is submitted", async () => {
    const vm = mockViewModel();
    const user = userEvent.setup();
    render(<ResourceWidgetView widget={WIDGET} readOnly={false} />);

    const toggleBtn = screen.getByRole("button", { name: /add resource/i });
    await user.click(toggleBtn);

    const titleInput = screen.getByPlaceholderText("Name or paste a URL...");
    await user.type(titleInput, "My Link");
    await user.type(
      screen.getByPlaceholderText("URL (optional)"),
      "https://new.link",
    );
    await user.click(screen.getByRole("button", { name: "Add resource" }));

    expect(vm.createResource).toHaveBeenCalledWith({
      description: "new.link",
      rating: 0,
      tag: undefined,
      url: "https://new.link",
      title: "My Link",
    });
  });

  it("calls setRating when a star is clicked", async () => {
    const vm = mockViewModel({
      resources: RESOURCES,
      displayedResources: RESOURCES,
    });
    const user = userEvent.setup();
    render(<ResourceWidgetView widget={WIDGET} readOnly={false} />);

    const rate3 = screen.getAllByLabelText("Rate 3 stars")[0];
    await user.click(rate3);

    expect(vm.setRating).toHaveBeenCalledWith("r1", 3);
  });

  it("calls updateResource when note text changes", async () => {
    const vm = mockViewModel({
      resources: RESOURCES,
      displayedResources: RESOURCES,
    });
    const user = userEvent.setup();
    render(<ResourceWidgetView widget={WIDGET} readOnly={false} />);

    await user.click(screen.getAllByRole("button", { name: "Note" })[0]);
    await user.type(
      screen.getByPlaceholderText("Add a note…"),
      "great resource",
    );

    expect(vm.updateResource).toHaveBeenLastCalledWith("r1", {
      notes: "great resource",
    });
  });

  it("hides add form and note controls when readOnly", () => {
    mockViewModel({ resources: RESOURCES, displayedResources: RESOURCES });
    render(<ResourceWidgetView widget={WIDGET} readOnly={true} />);

    expect(
      screen.queryByRole("button", { name: /add resource/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Note" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
  });

  it("passes default legacy state to the viewmodel", () => {
    mockViewModel();
    render(<ResourceWidgetView widget={WIDGET} readOnly={false} />);

    expect(useResourceWidgetViewModel).toHaveBeenCalledWith("w1", {
      sortMode: "added",
      searchQuery: "",
      activeTag: null,
    });
  });

  it("updates viewmodel params when sort and search are changed", async () => {
    mockViewModel({
      resources: RESOURCES,
      tags: ["docs", "guides"],
      displayedResources: RESOURCES,
    });
    const user = userEvent.setup();
    render(<ResourceWidgetView widget={WIDGET} readOnly={false} />);

    await user.click(screen.getByRole("button", { name: "Rating" }));
    await user.type(screen.getByPlaceholderText("Search..."), "guid");
    await user.click(screen.getByRole("button", { name: "guides" }));

    expect(useResourceWidgetViewModel).toHaveBeenLastCalledWith("w1", {
      sortMode: "rating",
      searchQuery: "guid",
      activeTag: "guides",
    });
  });
});
