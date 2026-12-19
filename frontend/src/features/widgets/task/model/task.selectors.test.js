import { describe, it, expect } from "vitest";
import { getProgress, sortByOrder, nextPriority, nextRecurrence } from "./task.selectors";

describe("getProgress", () => {
  it("returns zero for empty tasks", () => {
    expect(getProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it("calculates correct percentage", () => {
    const tasks = [
      { id: "1", done: true },
      { id: "2", done: false },
    ];
    expect(getProgress(tasks)).toEqual({ done: 1, total: 2, percent: 50 });
  });

  it("returns 100 when all done", () => {
    const tasks = [
      { id: "1", done: true },
      { id: "2", done: true },
      { id: "3", done: true },
    ];
    expect(getProgress(tasks)).toEqual({ done: 3, total: 3, percent: 100 });
  });
});

describe("sortByOrder", () => {
  it("sorts tasks by order ascending", () => {
    const tasks = [
      { id: "a", order: 2 },
      { id: "b", order: 0 },
      { id: "c", order: 1 },
    ];
    const sorted = sortByOrder(tasks);
    expect(sorted.map((t) => t.id)).toEqual(["b", "c", "a"]);
  });

  it("does not mutate the original array", () => {
    const tasks = [{ id: "a", order: 1 }, { id: "b", order: 0 }];
    const sorted = sortByOrder(tasks);
    expect(sorted).not.toBe(tasks);
  });
});

describe("nextPriority", () => {
  it("cycles null → high → medium → low → null", () => {
    expect(nextPriority(null)).toBe("high");
    expect(nextPriority("high")).toBe("medium");
    expect(nextPriority("medium")).toBe("low");
    expect(nextPriority("low")).toBe(null);
  });
});

describe("nextRecurrence", () => {
  it("cycles null → daily → weekly → null", () => {
    expect(nextRecurrence(null)).toBe("daily");
    expect(nextRecurrence("daily")).toBe("weekly");
    expect(nextRecurrence("weekly")).toBe(null);
  });
});
