import { describe, expect, it } from "vitest";

import { isOpeningCall } from "./opening";

describe("isOpeningCall", () => {
  it("opens a silent first call when there is context", () => {
    expect(isOpeningCall(false, 0, 0, "Goal: get a pilot date")).toBe(true);
  });

  it("does nothing with empty or blank context", () => {
    expect(isOpeningCall(false, 0, 0, "")).toBe(false);
    expect(isOpeningCall(false, 0, 0, "  \n ")).toBe(false);
  });

  it("fires only once: not after a call was made, even if it returned no whisper", () => {
    expect(isOpeningCall(true, 0, 0, "Goal: get a pilot date")).toBe(false);
  });

  it("is not needed when words were heard or a whisper exists", () => {
    expect(isOpeningCall(false, 5, 0, "Goal: get a pilot date")).toBe(false);
    expect(isOpeningCall(false, 0, 1, "Goal: get a pilot date")).toBe(false);
  });
});
