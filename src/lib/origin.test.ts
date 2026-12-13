import { describe, expect, it } from "vitest";

import { isCrossOrigin } from "./origin";

function post(headers: Record<string, string>): Request {
  return new Request("http://localhost:3000/api/notes", { method: "POST", headers });
}

describe("isCrossOrigin", () => {
  it("allows requests without an Origin header", () => {
    expect(isCrossOrigin(post({ host: "localhost:3000" }))).toBe(false);
  });

  it("allows a same-origin request", () => {
    expect(isCrossOrigin(post({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(false);
  });

  it("rejects another site's origin", () => {
    expect(isCrossOrigin(post({ origin: "https://evil.example", host: "localhost:3000" }))).toBe(true);
  });

  it("rejects Origin: null without throwing", () => {
    expect(isCrossOrigin(post({ origin: "null", host: "localhost:3000" }))).toBe(true);
  });
});
