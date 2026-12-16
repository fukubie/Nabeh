export interface Notes {
  points: string[];
  decisions: string[];
  actions: string[];
}

export function notesToMarkdown(s: { startedAt: string; notes: Notes; title?: string }): string {
  const d = new Date(s.startedAt);
  const section = (title: string, items: string[], prefix = "- ") =>
    `## ${title}\n\n${items.length ? items.map((i) => prefix + i).join("\n") : "_None yet._"}\n`;
  return [
    `# ${s.title ? `${s.title} ·` : "Meeting Notes —"} ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}\n`,
    section("Key Points", s.notes.points),
    section("Decisions", s.notes.decisions),
    section("Action Items", s.notes.actions, "- [ ] "),
  ].join("\n");
}

/** Append-only, case-insensitive de-duplicated merge of LLM deltas. */
export function mergeNotes(n: Notes, u: { new_points: string[]; decisions: string[]; action_items: string[] }): Notes {
  const add = (base: string[], extra: string[]) => {
    const seen = new Set(base.map((x) => x.toLowerCase()));
    return [...base, ...extra.filter((x) => !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()))];
  };
  return { points: add(n.points, u.new_points), decisions: add(n.decisions, u.decisions), actions: add(n.actions, u.action_items) };
}
