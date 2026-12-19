import {
  COLLAPSED_H,
  COLS,
  COL_GAP,
  EXPANDED_H,
  PADDING,
  ROW_GAP,
} from "../constants/grid";

const GRID_ROWS = 50;
const ADD_TILE_ID = "add_tile";

function isExpanded(tile, activeLens) {
  if (tile.pinned) {
    return true;
  }
  if (activeLens.length === 0) {
    return true;
  }

  if (activeLens.includes("Today")) {
    return Boolean(tile?.__todayMatch) || (tile.tags ?? []).includes("Today");
  }

  return (tile.tags ?? []).some((tag) => activeLens.includes(tag));
}

function byPinnedThenOrder(a, b) {
  if (a.pinned !== b.pinned) {
    return a.pinned ? -1 : 1;
  }
  return a.order - b.order;
}

function createOccupancyGrid() {
  return Array.from({ length: GRID_ROWS }, () => new Array(COLS).fill(false));
}

function fitsAt(grid, row, col, w, h) {
  if (col + w > COLS || row + h > GRID_ROWS) {
    return false;
  }
  for (let r = row; r < row + h; r += 1) {
    for (let c = col; c < col + w; c += 1) {
      if (grid[r][c]) {
        return false;
      }
    }
  }
  return true;
}

// Row-major first-fit scan: a tile that doesn't fit in the remaining columns
// of a row wraps to the next row rather than overflowing the container.
function findFirstFit(grid, w, h) {
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (fitsAt(grid, row, col, w, h)) {
        return { row, col };
      }
    }
  }
  return null;
}

function occupy(grid, row, col, w, h) {
  for (let r = row; r < row + h; r += 1) {
    for (let c = col; c < col + w; c += 1) {
      grid[r][c] = true;
    }
  }
}

function computeBentoLayout(tiles, activeLens = [], containerWidth) {
  const layout = new Map();
  const colW = (containerWidth - PADDING * 2 - (COLS - 1) * COL_GAP) / COLS;

  const expandedTiles = [];
  const collapsedTiles = [];
  for (const t of tiles) {
    (isExpanded(t, activeLens) ? expandedTiles : collapsedTiles).push(t);
  }
  expandedTiles.sort(byPinnedThenOrder);
  collapsedTiles.sort((a, b) => a.order - b.order);

  const grid = createOccupancyGrid();
  let expandedRowCount = 0;

  for (const t of expandedTiles) {
    const spot = findFirstFit(grid, t.w, t.h);
    occupy(grid, spot.row, spot.col, t.w, t.h);

    layout.set(t.id, {
      left: PADDING + spot.col * (colW + COL_GAP),
      top: spot.row * (EXPANDED_H + ROW_GAP),
      width: t.w * colW + (t.w - 1) * COL_GAP,
      height: t.h * EXPANDED_H + (t.h - 1) * ROW_GAP,
      collapsed: false,
    });

    expandedRowCount = Math.max(expandedRowCount, spot.row + t.h);
  }

  // add_tile always joins the expanded grid. Its row footprint must be
  // reserved before laying out collapsed tiles to avoid vertical overlap.
  const addTileSpot = findFirstFit(grid, 1, 1);
  const expandedFootprintRows = Math.max(expandedRowCount, addTileSpot.row + 1);

  layout.set(ADD_TILE_ID, {
    left: PADDING + addTileSpot.col * (colW + COL_GAP),
    top: addTileSpot.row * (EXPANDED_H + ROW_GAP),
    width: colW,
    height: EXPANDED_H,
    collapsed: false,
  });

  const collapsedRowTop = expandedFootprintRows * (EXPANDED_H + ROW_GAP);

  collapsedTiles.forEach((t, index) => {
    const row = Math.floor(index / COLS);
    const col = index % COLS;

    layout.set(t.id, {
      left: PADDING + col * (colW + COL_GAP),
      top: collapsedRowTop + row * (COLLAPSED_H + ROW_GAP),
      width: colW,
      height: COLLAPSED_H,
      collapsed: true,
    });
  });

  // Includes add_tile's own bottom (beyond §5's literal "expanded/collapsed"
  // wording) so its card is never clipped when it's the tallest element.
  let maxBottom = 0;
  for (const rect of layout.values()) {
    maxBottom = Math.max(maxBottom, rect.top + rect.height);
  }

  layout.set("__height__", { height: maxBottom + PADDING });

  return layout;
}

export { computeBentoLayout };
