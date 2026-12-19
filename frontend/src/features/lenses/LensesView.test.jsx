import { useUiStore } from "@/stores/uiStore";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { LensesView } from "./LensesView";

const BASE_STORE_STATE = {
  activeLens: [],
  isCommandPaletteOpen: false,
  expandedTileId: null,
  isSandboxOpen: false,
  sandboxHighlightTileId: null,
};

describe("LensesView", () => {
  beforeEach(() => {
    useUiStore.setState(BASE_STORE_STATE);
  });

  it("renders unique tags across tiles", () => {
    render(
      <LensesView
        tiles={[
          { id: "t1", tags: ["Study", "Work"] },
          { id: "t2", tags: ["Study"] },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Study" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Work" })).toBeInTheDocument();
  });

  it("renders the Today system lens even without a matching tile tag", () => {
    render(<LensesView tiles={[{ id: "t1", tags: ["Study"] }]} />);

    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
  });

  it("toggles an active lens on and off when chip is clicked", async () => {
    const user = userEvent.setup();

    render(<LensesView tiles={[{ id: "t1", tags: ["Study", "Work"] }]} />);

    await user.click(screen.getByRole("button", { name: "Study" }));
    expect(useUiStore.getState().activeLens).toEqual(["Study"]);

    await user.click(screen.getByRole("button", { name: "Study" }));
    expect(useUiStore.getState().activeLens).toEqual([]);
  });

  it("toggles the Today system lens on and off", async () => {
    const user = userEvent.setup();

    render(<LensesView tiles={[{ id: "t1", tags: ["Study"] }]} />);

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(useUiStore.getState().activeLens).toEqual(["Today"]);

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(useUiStore.getState().activeLens).toEqual([]);
  });
});
