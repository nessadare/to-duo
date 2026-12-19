import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import AppShell from "./AppShell";

describe("AppShell", () => {
  it("renders without throwing", () => {
    expect(() => render(<AppShell />)).not.toThrow();
  });
});
