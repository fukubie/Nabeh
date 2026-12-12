import { describe, expect, it } from "vitest";
import { mergeNotes, notesToMarkdown, type Notes } from "./notes";

const empty = (): Notes => ({ points: [], decisions: [], actions: [] });
const update = (p: string[], d: string[] = [], a: string[] = []) => ({ new_points: p, decisions: d, action_items: a });

describe("mergeNotes", () => {
  it("ignores duplicates case-insensitively", () => {
    const once = mergeNotes(empty(), update(["Ship on Friday"]));
    expect(mergeNotes(once, update(["ship on FRIDAY", "Book the room"])).points).toEqual(["Ship on Friday", "Book the room"]);
  });

  it("appends new items in order", () => {
    const n = mergeNotes(empty(), update(["a", "b"], ["c"], ["d", "e"]));
    expect(n).toEqual({ points: ["a", "b"], decisions: ["c"], actions: ["d", "e"] });
  });

  it("keeps the three sections apart", () => {
    expect(mergeNotes(empty(), update(["same"], ["same"], ["same"]))).toEqual({ points: ["same"], decisions: ["same"], actions: ["same"] });
  });

  it("returns the same lists when there is nothing new", () => {
    const n = mergeNotes(empty(), update(["One"], ["Two"], ["Three"]));
    expect(mergeNotes(n, update(["one"], ["two"], ["three"]))).toEqual(n);
  });
});

describe("notesToMarkdown", () => {
  const startedAt = "2026-12-11T09:30:00.000Z";

  it("renders empty sections as _None yet._", () => {
    const md = notesToMarkdown({ startedAt, notes: empty() });
    expect(md).toContain("## Key Points");
    expect(md.match(/_None yet\._/g)).toHaveLength(3);
  });

  it("renders action items as task boxes", () => {
    const md = notesToMarkdown({ startedAt, notes: { points: ["p"], decisions: ["d"], actions: ["Send recap"] } });
    expect(md).toContain("- p");
    expect(md).toContain("- d");
    expect(md).toContain("- [ ] Send recap");
  });

  it("opens with the meeting title", () => {
    expect(notesToMarkdown({ startedAt, notes: empty() }).split("\n")[0]).toMatch(/^# Meeting Notes — /);
  });
});
