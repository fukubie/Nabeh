import { describe, expect, it } from "vitest";

import { mergeNotes, notesToMarkdown } from "./notes";

const none = { points: [], decisions: [], actions: [] };

describe("mergeNotes", () => {
  it("ignores duplicates, case-insensitively", () => {
    const out = mergeNotes(
      { points: ["Budget is tight"], decisions: ["Use the shared sheet"], actions: ["Send the numbers"] },
      { new_points: ["budget is TIGHT"], decisions: ["use the shared sheet"], action_items: ["SEND THE NUMBERS", "send the numbers"] },
    );
    expect(out).toEqual({ points: ["Budget is tight"], decisions: ["Use the shared sheet"], actions: ["Send the numbers"] });
  });

  it("appends new items in order", () => {
    const out = mergeNotes(
      { points: ["a"], decisions: [], actions: [] },
      { new_points: ["b", "c"], decisions: ["d1", "d2"], action_items: ["x"] },
    );
    expect(out).toEqual({ points: ["a", "b", "c"], decisions: ["d1", "d2"], actions: ["x"] });
  });
});

describe("notesToMarkdown", () => {
  const startedAt = "2026-01-02T10:30:00.000Z";

  it("renders empty sections as _None yet._", () => {
    const md = notesToMarkdown({ startedAt, notes: none });
    expect(md).toContain("## Key Points\n\n_None yet._\n");
    expect(md).toContain("## Decisions\n\n_None yet._\n");
    expect(md).toContain("## Action Items\n\n_None yet._\n");
  });

  it("renders action items as - [ ] ...", () => {
    const md = notesToMarkdown({ startedAt, notes: { points: ["p"], decisions: ["d"], actions: ["Send the numbers", "Book a room"] } });
    expect(md).toContain("## Key Points\n\n- p\n");
    expect(md).toContain("## Decisions\n\n- d\n");
    expect(md).toContain("## Action Items\n\n- [ ] Send the numbers\n- [ ] Book a room\n");
  });
});
