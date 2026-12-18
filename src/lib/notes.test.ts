import { describe, expect, it } from "vitest";

import { mergeNotes, notesToMarkdown, type Notes } from "./notes";

const empty: Notes = { points: [], decisions: [], actions: [] };

describe("mergeNotes", () => {
  it("ignores duplicates, case-insensitively", () => {
    const base: Notes = { points: ["Budget is tight"], decisions: ["Use the shared sheet"], actions: ["Send the numbers"] };
    const out = mergeNotes(base, {
      new_points: ["BUDGET IS TIGHT", "budget is tight"],
      decisions: ["use the shared sheet"],
      action_items: ["send THE numbers", "Send the numbers"],
    });
    expect(out).toEqual(base);
  });

  it("also ignores duplicates within the same update", () => {
    const out = mergeNotes(empty, { new_points: ["Launch in May", "launch in may"], decisions: [], action_items: [] });
    expect(out.points).toEqual(["Launch in May"]);
  });

  it("appends new items in order", () => {
    const base: Notes = { points: ["a"], decisions: ["d1"], actions: ["x"] };
    const out = mergeNotes(base, { new_points: ["b", "c"], decisions: ["d2", "d3"], action_items: ["y", "z"] });
    expect(out).toEqual({ points: ["a", "b", "c"], decisions: ["d1", "d2", "d3"], actions: ["x", "y", "z"] });
  });
});

describe("notesToMarkdown", () => {
  const startedAt = "2026-01-15T10:30:00.000Z";

  it("renders empty sections as _None yet._", () => {
    const md = notesToMarkdown({ startedAt, notes: empty });
    expect(md).toContain("## Key Points\n\n_None yet._\n");
    expect(md).toContain("## Decisions\n\n_None yet._\n");
    expect(md).toContain("## Action Items\n\n_None yet._\n");
  });

  it("uses the meeting name as the notes title", () => {
    const md = notesToMarkdown({ startedAt, notes: empty, title: "Weekly sync" });
    expect(md.split("\n")[0]).toMatch(/^# Weekly sync · /);
  });

  it("keeps the default heading when the meeting has no name", () => {
    const md = notesToMarkdown({ startedAt, notes: empty });
    expect(md.split("\n")[0]).toMatch(/^# Meeting Notes — /);
  });

  it("renders action items as - [ ] checkboxes", () => {
    const md = notesToMarkdown({
      startedAt,
      notes: { points: ["Budget is tight"], decisions: ["Use the shared sheet"], actions: ["Send the numbers", "Book the room"] },
    });
    expect(md).toContain("## Action Items\n\n- [ ] Send the numbers\n- [ ] Book the room\n");
    expect(md).toContain("## Key Points\n\n- Budget is tight\n");
    expect(md).toContain("## Decisions\n\n- Use the shared sheet\n");
  });
});
