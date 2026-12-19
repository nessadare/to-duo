import { describe, it, expect } from "vitest";

import { tokens, fonts } from "./tokens";

describe("tokens", () => {
  it("exports a defined gold accent for both themes", () => {
    expect(tokens.dark.gold).toBeDefined();
    expect(tokens.light.gold).toBeDefined();
  });

  it("exports void/base/surface for both themes", () => {
    for (const theme of ["dark", "light"]) {
      expect(tokens[theme].void).toBeDefined();
      expect(tokens[theme].base).toBeDefined();
      expect(tokens[theme].surface).toBeDefined();
    }
  });

  it("exports the three font families", () => {
    expect(fonts.body).toContain("DM Sans");
    expect(fonts.display).toContain("Playfair Display");
    expect(fonts.mono).toContain("JetBrains Mono");
  });
});
