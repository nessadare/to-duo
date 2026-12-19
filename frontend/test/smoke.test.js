import { describe, it, expect } from "vitest";

describe("vitest jsdom runner", () => {
  it("runs in the configured jsdom environment", () => {
    expect(1).toBe(1);
  });

  it("stubs window.matchMedia and ResizeObserver", () => {
    expect(typeof window.matchMedia).toBe("function");
    expect(typeof window.ResizeObserver).toBe("function");
  });
});
