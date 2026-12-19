// Placeholder palette (no reference design exists yet) — void/base/surface
// are background layers from deepest to most elevated; gold is the shared
// accent, kept identical across themes rather than re-tuned for contrast.
const tokens = {
  dark: {
    void: "#0A0A0A",
    base: "#111111",
    surface: "#181818",
    gold: "#E5B143",
  },
  light: {
    void: "#FDFBF7",
    base: "#F5F1EA",
    surface: "#ECE6DB",
    gold: "#D4A24C",
  },
};

const fonts = {
  body: "'DM Sans', sans-serif",
  display: "'Playfair Display', serif",
  mono: "'JetBrains Mono', monospace",
};

const colors = {
  tileDefault: "#2A2A2A",
};

export { colors, fonts, tokens };
