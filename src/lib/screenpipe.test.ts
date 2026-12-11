import { afterEach, describe, expect, it, vi } from "vitest";

import { SCREENPIPE_TOKEN_ERROR, ScreenpipePoller } from "./screenpipe";

const respond = (status: number) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ data: [] }), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("ScreenpipePoller token", () => {
  it("sends the bearer token when one is set", async () => {
    const fetch = respond(200);
    vi.stubGlobal("fetch", fetch);
    await new ScreenpipePoller().poll(undefined, "abc");
    expect(fetch.mock.calls[0][1]).toMatchObject({ headers: { Authorization: "Bearer abc" } });
  });

  it("sends no auth header without a token", async () => {
    const fetch = respond(200);
    vi.stubGlobal("fetch", fetch);
    await new ScreenpipePoller().poll();
    expect(fetch.mock.calls[0][1]).toMatchObject({ headers: undefined });
  });

  it.each([401, 403])("explains a %i as a missing token", async (status) => {
    vi.stubGlobal("fetch", respond(status));
    await expect(new ScreenpipePoller().poll()).rejects.toThrow(SCREENPIPE_TOKEN_ERROR);
  });
});
