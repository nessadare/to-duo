import { DEFAULT_TAGS } from "@/shared/constants/tags";

function selectVisibleTiles(tiles, activeLens) {
  if (!Array.isArray(activeLens) || activeLens.length === 0) {
    return tiles;
  }

  return tiles.filter((tile) => tile.pinned || tile.tags?.some((tag) => activeLens.includes(tag)));
}

function sortWidgets(widgets = []) {
  return [...widgets].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function getFirstWidget(tile) {
  return sortWidgets(tile?.widgets)[0] ?? null;
}

function collectAllTags(tiles) {
  const tags = new Set(DEFAULT_TAGS);
  for (const tile of tiles) {
    for (const tag of tile.tags ?? []) {
      tags.add(tag);
    }
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

export { selectVisibleTiles, sortWidgets, getFirstWidget, collectAllTags };
