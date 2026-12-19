import { useUiStore } from "@/stores/uiStore";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { CommandPalette } from "./CommandPalette";

const BASE_STORE_STATE = {
  activeLens: [],
  isCommandPaletteOpen: false,
  expandedTileId: null,
  isSandboxOpen: false,
  sandboxHighlightTileId: null,
};

const TILES = [{ id: "t1", tags: ["Study", "Work"] }];

describe("CommandPalette", () => {
  beforeEach(() => {
    useUiStore.setState(BASE_STORE_STATE);
  });

  it("opens with Ctrl+K and Cmd+K, and closes with Esc", async () => {
    render(<CommandPalette tiles={TILES} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(
      screen.getByRole("dialog", { name: "Command Palette" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Command Palette" }),
      ).not.toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(
      screen.getByRole("dialog", { name: "Command Palette" }),
    ).toBeInTheDocument();
  });

  it("searching Study surfaces Filter: Study command", async () => {
    const user = userEvent.setup();

    render(<CommandPalette tiles={TILES} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await user.type(screen.getByPlaceholderText("Search commands"), "Study");

    expect(
      screen.getByRole("button", { name: "Filter: Study" }),
    ).toBeInTheDocument();
  });

  it("clear filters command empties activeLens", async () => {
    const user = userEvent.setup();

    useUiStore.setState({ activeLens: ["Study"] });

    render(<CommandPalette tiles={TILES} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await user.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(useUiStore.getState().activeLens).toEqual([]);
  });
});
