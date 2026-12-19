const TILE_SIZES = {
  small: { w: 1, h: 1, label: "Small (1×1)" },
  medium: { w: 2, h: 1, label: "Medium (2×1)" },
  large: { w: 2, h: 2, label: "Large (2×2)" },
  wide: { w: 3, h: 1, label: "Wide (3×1)" },
};

const TILE_COLORS = [
  { name: "Violet", value: "#9B6BFF" },
  { name: "Rose", value: "#D95B78" },
  { name: "Teal", value: "#2A9D8F" },
  { name: "Lime", value: "#6DBB57" },
  { name: "Sky", value: "#3B82F6" },
  { name: "Amber", value: "#FFB347" },
  { name: "Gold", value: "#E5B143" },
];

const TILE_EMOJIS = [
  "∑",
  "✦",
  "◈",
  "⟁",
  "◉",
  "⬡",
  "◆",
  "∎",
  "⊕",
  "⬢",
  "◯",
  "⬟",
];

const EMPTY_TILE_EMOJI = "◈";
const DEFAULT_TILE_EMOJI = "∎";
const DEFAULT_TILE_COLOR = "#9B6BFF";
const DEFAULT_TILE_SIZE_KEY = "small";
const DEFAULT_TILE_PINNED = false;
const BLANK_TILE_PALETTE = TILE_COLORS.map(({ value }) => value);

export {
  BLANK_TILE_PALETTE,
  DEFAULT_TILE_COLOR,
  DEFAULT_TILE_EMOJI,
  DEFAULT_TILE_PINNED,
  DEFAULT_TILE_SIZE_KEY,
  EMPTY_TILE_EMOJI,
  TILE_COLORS,
  TILE_EMOJIS,
  TILE_SIZES,
};
