import { afterEach, describe, expect, it, vi } from "vitest";

import { ScreenpipePoller, tagSpeaker } from "./screenpipe";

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
    expect(fetch.mock.calls[0][1]?.headers).toBeUndefined();
  });

  it.each([401, 403])("explains a %i as a missing token", async (status) => {
    vi.stubGlobal("fetch", respond(status));
    await expect(new ScreenpipePoller().poll()).rejects.toThrow("Screenpipe needs its API token — paste it in Settings.");
  });
});

describe("tagSpeaker", () => {
  it("reads is_input_device", () => {
    expect(tagSpeaker({ is_input_device: true })).toBe("You");
    expect(tagSpeaker({ is_input_device: false })).toBe("Other");
  });

  it("reads device_type", () => {
    expect(tagSpeaker({ device_type: "input" })).toBe("You");
    expect(tagSpeaker({ device_type: "output" })).toBe("Other");
  });

  it("reads (input) or (output) in the device name", () => {
    expect(tagSpeaker({ device_name: "MacBook Pro Microphone (input)" })).toBe("You");
    expect(tagSpeaker({ device_name: "MacBook Pro Speakers (output)" })).toBe("Other");
  });

  it("returns null when there is no device info", () => {
    expect(tagSpeaker({})).toBeNull();
  });
});
