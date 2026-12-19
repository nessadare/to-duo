import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MediaGridWidgetView } from "./MediaGridWidgetView";

vi.mock("../viewmodel/useMediaGridWidgetViewModel", () => ({
  useMediaGridWidgetViewModel: vi.fn(),
}));

import { useMediaGridWidgetViewModel } from "../viewmodel/useMediaGridWidgetViewModel";

const WIDGET = { id: "w1", type: "mediagrid", title: "Photos" };

function mockViewModel(overrides = {}) {
  const defaults = {
    mediaItems: [],
    isLoading: false,
    createMediaItem: vi.fn(),
    toggleFavorite: vi.fn(),
    updateMediaItem: vi.fn(),
    deleteMediaItem: vi.fn(),
  };
  const vm = { ...defaults, ...overrides };
  useMediaGridWidgetViewModel.mockReturnValue(vm);
  return vm;
}

const ITEMS = [
  {
    id: "m1",
    source: "https://img.test/photo.jpg",
    title: "Photo",
    caption: null,
    favorite: false,
    order: 0,
  },
  {
    id: "m2",
    source: null,
    title: "No Image",
    caption: "placeholder",
    favorite: true,
    order: 1,
  },
];

describe("MediaGridWidgetView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders media items as background images and placeholder when no source", () => {
    mockViewModel({ mediaItems: ITEMS });
    render(<MediaGridWidgetView widget={WIDGET} readOnly={false} />);

    const cellWithImage = screen.getByTestId("media-cell-m1");
    expect(cellWithImage.style.backgroundImage).toContain(
      "https://img.test/photo.jpg",
    );

    const cellPlaceholder = screen.getByTestId("media-cell-m2");
    expect(cellPlaceholder.style.backgroundImage).toBe("");
  });

  it("calls createMediaItem when image URL is submitted", async () => {
    const vm = mockViewModel();
    const user = userEvent.setup();
    render(<MediaGridWidgetView widget={WIDGET} readOnly={false} />);

    await user.click(screen.getByRole("button", { name: /add media/i }));

    await user.type(
      screen.getByPlaceholderText("Image URL…"),
      "https://img.test/new.jpg{Enter}",
    );

    expect(vm.createMediaItem).toHaveBeenCalledWith({
      source: "https://img.test/new.jpg",
    });
  });

  it("calls toggleFavorite when favorite button is clicked", async () => {
    const vm = mockViewModel({ mediaItems: ITEMS });
    const user = userEvent.setup();
    render(<MediaGridWidgetView widget={WIDGET} readOnly={false} />);

    const unfavBtn = screen.getAllByLabelText("Unfavorite")[0];
    await user.click(unfavBtn);

    expect(vm.toggleFavorite).toHaveBeenCalledWith("m2", true);
  });

  it("hides add form and delete buttons when readOnly", () => {
    mockViewModel({ mediaItems: ITEMS });
    render(<MediaGridWidgetView widget={WIDGET} readOnly={true} />);

    expect(
      screen.queryByRole("button", { name: /add media/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Image URL…")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Delete media "Photo"'),
    ).not.toBeInTheDocument();
  });
});
