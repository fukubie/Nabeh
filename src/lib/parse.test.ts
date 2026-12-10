import { describe, expect, it } from "vitest";

import { parseResult, strArr } from "./parse";

const empty = { new_points: [], decisions: [], action_items: [] };

describe("parseResult", () => {
  it("reads plain JSON", () => {
    const out = parseResult(
      '{"whisper":"Ask about the budget","notes_update":{"new_points":[" budget "],"decisions":["use the shared sheet"],"action_items":["send the numbers"]}}',
    );
    expect(out).toEqual({
      whisper: "Ask about the budget",
      notes_update: { new_points: ["budget"], decisions: ["use the shared sheet"], action_items: ["send the numbers"] },
    });
  });

  it("reads JSON inside a ```json fence", () => {
    const out = parseResult('```json\n{"whisper":"Say hello"}\n```');
    expect(out).toEqual({ whisper: "Say hello", notes_update: empty });
  });

  it("ignores a  thinking block before the JSON", () => {
    const out = parseResult(
      '<think>The model first wrote {"not":"this one"} in the block, then the answer.</think>{"whisper":"Ask about the deadline"}',
    );
    expect(out).toEqual({ whisper: "Ask about the deadline", notes_update: empty });
  });

  it("returns an empty whisper and empty arrays for garbage", () => {
    expect(parseResult("I could not find anything useful.")).toEqual({ whisper: "", notes_update: empty });
  });

  it("keeps a whisper of exactly 30 words", () => {
    const words = Array.from({ length: 30 }, (_, i) => `w${i + 1}`);
    expect(parseResult(JSON.stringify({ whisper: words.join(" ") })).whisper).toBe(words.join(" "));
  });

  it("cuts a whisper over 30 words to 25 words and an ellipsis", () => {
    const words = Array.from({ length: 40 }, (_, i) => `w${i + 1}`);
    expect(parseResult(JSON.stringify({ whisper: words.join(" ") })).whisper).toBe(`${words.slice(0, 25).join(" ")}…`);
  });
});

describe("strArr", () => {
  it("keeps only non-empty strings, trimmed", () => {
    expect(strArr([" a ", "", "   ", 3, null, "b"])).toEqual(["a", "b"]);
  });

  it("returns an empty array when the value is not an array", () => {
    expect(strArr("nope")).toEqual([]);
  });
});
