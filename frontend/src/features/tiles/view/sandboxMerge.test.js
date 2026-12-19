import { describe, expect, it } from "vitest";
import { buildSandboxMergePlan } from "./sandboxMerge";

describe("buildSandboxMergePlan", () => {
  it("reuses an existing widget of the matching type and prefers the sandbox text for content", () => {
    const widgets = [{ id: "w1", type: "resource", title: "Links" }];
    const plan = buildSandboxMergePlan(
      {
        id: "sandbox-1",
        type: "link",
        text: "Docs",
        data: { url: "https://example.com" },
      },
      widgets,
    );

    expect(plan.targetType).toBe("resource");
    expect(plan.widget).toEqual(widgets[0]);
    expect(plan.title).toBe("Links");
  });

  it("maps sandbox resource items to resource widget targets", () => {
    const widgets = [{ id: "w1", type: "resource", title: "Reading" }];
    const plan = buildSandboxMergePlan(
      {
        id: "sandbox-2",
        type: "resource",
        text: "Article",
      },
      widgets,
    );

    expect(plan.targetType).toBe("resource");
    expect(plan.widget).toEqual(widgets[0]);
    expect(plan.title).toBe("Reading");
  });

  it("never reuses an existing note widget for note sandbox drops", () => {
    const widgets = [{ id: "note-1", type: "note", title: "Daily Notes" }];
    const plan = buildSandboxMergePlan(
      {
        id: "sandbox-3",
        type: "note",
        text: "Standalone note",
      },
      widgets,
    );

    expect(plan.targetType).toBe("note");
    expect(plan.widget).toBeNull();
    expect(plan.title).toBe("Note");
  });
});
