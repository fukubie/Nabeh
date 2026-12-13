import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MicListener, TAB_UNSUPPORTED } from "./mic";

// Minimal stand-in for the browser's SpeechRecognition.
class FakeRecognition {
  static last: FakeRecognition;
  static throwOnTrack = false;
  startArgs: unknown[][] = [];
  onresult?: (e: unknown) => void;
  onerror?: (e: unknown) => void;
  constructor() {
    FakeRecognition.last = this;
  }
  start(...args: unknown[]) {
    if (FakeRecognition.throwOnTrack && args.length) throw new TypeError("not supported");
    this.startArgs.push(args);
  }
  abort() {}
  say(text: string) {
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
  }
}

const track = { readyState: "live" } as unknown as MediaStreamTrack;

beforeEach(() => {
  FakeRecognition.throwOnTrack = false;
  vi.stubGlobal("window", { SpeechRecognition: FakeRecognition });
  vi.stubGlobal("navigator", { language: "en-US" });
});
afterEach(() => vi.unstubAllGlobals());

describe("MicListener", () => {
  it("listens to the microphone and leaves lines untagged when no track is given", () => {
    const m = new MicListener();
    m.start();
    expect(FakeRecognition.last.startArgs).toEqual([[]]);
    FakeRecognition.last.say("hello");
    expect(m.drain()).toMatchObject([{ text: "hello", device: "microphone", speaker: null }]);
  });

  it("passes the tab track to start() and tags lines Other", () => {
    const m = new MicListener("", track);
    m.start();
    expect(FakeRecognition.last.startArgs).toEqual([[track]]);
    FakeRecognition.last.say("we can ship Friday");
    expect(m.drain()).toMatchObject([{ text: "we can ship Friday", device: "tab", speaker: "Other" }]);
    expect(m.error).toBeNull();
  });

  it("shows the calm one-line error when start(track) is unsupported", () => {
    FakeRecognition.throwOnTrack = true;
    const m = new MicListener("", track);
    m.start();
    expect(m.error).toBe(TAB_UNSUPPORTED);
  });

  it("shows the same error when the browser can't capture the track", () => {
    const m = new MicListener("", track);
    m.start();
    FakeRecognition.last.onerror?.({ error: "audio-capture" });
    expect(m.error).toBe(TAB_UNSUPPORTED);
  });
});
