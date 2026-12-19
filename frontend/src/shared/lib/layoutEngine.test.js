import { describe, expect, it } from "vitest";

import {
  COLLAPSED_H,
  COLS,
  COL_GAP,
  EXPANDED_H,
  PADDING,
  ROW_GAP,
} from "../constants/grid";
import { computeBentoLayout } from "./layoutEngine";

// containerWidth chosen so colW works out to a round 200px:
// (CONTAINER_WIDTH - PADDING*2 - (COLS-1)*COL_GAP) / COLS === 200
const CONTAINER_WIDTH = PADDING * 2 + (COLS - 1) * COL_GAP + COLS * 200;
const COL_W = 200;

function tile(id, overrides = {}) {
  return { id, w: 1, h: 1, pinned: false, tags: [], order: 0, ...overrides };
}

describe("computeBentoLayout", () => {
  it("fills one row with 4 1x1 tiles", () => {
    const tiles = [
      tile("a", { order: 0 }),
      tile("b", { order: 1 }),
      tile("c", { order: 2 }),
      tile("d", { order: 3 }),
    ];

    const layout = computeBentoLayout(tiles, [], CONTAINER_WIDTH);

    expect(layout.get("a")).toMatchObject({
      left: PADDING,
      top: 0,
      collapsed: false,
    });
    expect(layout.get("b")).toMatchObject({
      left: PADDING + (COL_W + COL_GAP),
      top: 0,
    });
    expect(layout.get("c")).toMatchObject({
      left: PADDING + 2 * (COL_W + COL_GAP),
      top: 0,
    });
    expect(layout.get("d")).toMatchObject({
      left: PADDING + 3 * (COL_W + COL_GAP),
      top: 0,
    });
  });

  it("wraps a 5th 1x1 tile to a second row", () => {
    const tiles = ["a", "b", "c", "d", "e"].map((id, index) =>
      tile(id, { order: index }),
    );

    const layout = computeBentoLayout(tiles, [], CONTAINER_WIDTH);

    expect(layout.get("e")).toMatchObject({
      left: PADDING,
      top: EXPANDED_H + ROW_GAP,
    });
  });

  it("places a 3x1 tile and a 1x1 tile side by side", () => {
    const tiles = [
      tile("wide", { w: 3, h: 1, order: 0 }),
      tile("narrow", { w: 1, h: 1, order: 1 }),
    ];

    const layout = computeBentoLayout(tiles, [], CONTAINER_WIDTH);

    expect(layout.get("wide")).toMatchObject({
      left: PADDING,
      top: 0,
      width: 3 * COL_W + 2 * COL_GAP,
      height: EXPANDED_H,
    });
    expect(layout.get("narrow")).toMatchObject({
      left: PADDING + 3 * (COL_W + COL_GAP),
      top: 0,
      width: COL_W,
    });
  });

  it("moves a non-matching, non-pinned tile to the collapsed row when a lens is active", () => {
    const tiles = [
      tile("study", { tags: ["Study"], order: 0 }),
      tile("work", { tags: ["Work"], order: 1 }),
    ];

    const layout = computeBentoLayout(tiles, ["Study"], CONTAINER_WIDTH);

    expect(layout.get("study")).toMatchObject({ collapsed: false });
    expect(layout.get("work")).toMatchObject({
      collapsed: true,
      height: COLLAPSED_H,
    });
  });

  it("keeps a pinned tile expanded even when it doesn't match the active lens", () => {
    const tiles = [
      tile("pinned-other", { pinned: true, tags: ["Work"], order: 0 }),
    ];

    const layout = computeBentoLayout(tiles, ["Study"], CONTAINER_WIDTH);

    expect(layout.get("pinned-other")).toMatchObject({ collapsed: false });
  });

  it("places add_tile in the expanded grid rather than the collapsed row, even when collapsed tiles exist", () => {
    const tiles = [
      tile("a", { tags: ["Study"], order: 0 }),
      tile("collapsed-one", { tags: ["Work"], order: 1 }),
    ];

    const layout = computeBentoLayout(tiles, ["Study"], CONTAINER_WIDTH);

    expect(layout.get("a")).toMatchObject({ collapsed: false });
    expect(layout.get("collapsed-one")).toMatchObject({ collapsed: true });
    expect(layout.get("add_tile")).toMatchObject({
      left: PADDING + (COL_W + COL_GAP),
      top: 0,
      collapsed: false,
    });
  });

  it("keeps collapsed rows below add_tile when add_tile lands on a new expanded row", () => {
    const expanded = ["a", "b", "c", "d"].map((id, index) =>
      tile(id, { tags: ["Study"], order: index }),
    );
    const collapsed = tile("collapsed-one", { tags: ["Work"], order: 10 });

    const layout = computeBentoLayout(
      [...expanded, collapsed],
      ["Study"],
      CONTAINER_WIDTH,
    );

    const addTile = layout.get("add_tile");
    const collapsedTile = layout.get("collapsed-one");

    expect(addTile.top).toBe(EXPANDED_H + ROW_GAP);
    expect(collapsedTile.top).toBeGreaterThanOrEqual(
      addTile.top + addTile.height + ROW_GAP,
    );
  });

  it("places add_tile in the first open 1x1 grid slot when there are no collapsed tiles", () => {
    const tiles = [tile("a", { order: 0 }), tile("b", { order: 1 })];

    const layout = computeBentoLayout(tiles, [], CONTAINER_WIDTH);

    expect(layout.get("add_tile")).toMatchObject({
      left: PADDING + 2 * (COL_W + COL_GAP),
      top: 0,
    });
  });

  it("computes __height__ as the true max bottom coordinate plus padding", () => {
    const tiles = [tile("tall", { w: 1, h: 2, order: 0 })];

    const layout = computeBentoLayout(tiles, [], CONTAINER_WIDTH);

    const tallRect = layout.get("tall");
    const expectedBottom = Math.max(
      tallRect.top + tallRect.height,
      layout.get("add_tile").top + layout.get("add_tile").height,
    );

    expect(layout.get("__height__")).toEqual({
      height: expectedBottom + PADDING,
    });
  });
});
