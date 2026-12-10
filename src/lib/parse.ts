export interface WhisperResult {
  whisper: string;
  notes_update: { new_points: string[]; decisions: string[]; action_items: string[] };
}

export const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()) : [];

/** Defensive parse: strips  thinking blocks and ``` fences, then grabs the outermost {...}. */
export function parseResult(raw: string): WhisperResult {
  let text = raw.replace(/<(think|thinking)>[\s\S]*?<\/\1>/gi, "").trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let obj: Record<string, unknown> = {};
  if (start !== -1 && end > start) {
    try {
      obj = JSON.parse(text.slice(start, end + 1));
    } catch {
      /* fall through to empty */
    }
  }
  const nu = (obj.notes_update ?? {}) as Record<string, unknown>;
  let whisper = typeof obj.whisper === "string" ? obj.whisper.trim() : "";
  const words = whisper.split(/\s+/);
  if (words.length > 30) whisper = words.slice(0, 25).join(" ") + "…";
  return {
    whisper,
    notes_update: { new_points: strArr(nu.new_points), decisions: strArr(nu.decisions), action_items: strArr(nu.action_items) },
  };
}
