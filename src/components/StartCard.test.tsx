import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import StartCard from "./StartCard";

const props = { title: "", context: "", error: null, setTitle: vi.fn(), setContext: vi.fn(), onStart: vi.fn(), onShareTab: vi.fn() };

afterEach(() => vi.unstubAllGlobals());

it("offers both ways to start when tab sharing is available", () => {
  vi.stubGlobal("window", { SpeechRecognition: class {} });
  vi.stubGlobal("navigator", { mediaDevices: { getDisplayMedia: vi.fn() } });
  const html = renderToStaticMarkup(<StartCard {...props} source="mic" />);
  expect(html).toContain("Share meeting tab and start");
  expect(html).toContain("Use microphone only");
  expect(html).toContain("Call in Zoom or Teams?");
});

it("offers only Start on a browser without tab sharing", () => {
  vi.stubGlobal("window", { webkitSpeechRecognition: class {} });
  vi.stubGlobal("navigator", { mediaDevices: {} });
  const html = renderToStaticMarkup(<StartCard {...props} source="mic" />);
  expect(html).toContain(">Start</button>");
  expect(html).toContain("Tab sharing needs Chrome or Edge on a computer.");
  expect(html).not.toContain("Use microphone only");
  expect(html).not.toContain("Zoom or Teams");
  expect(html).not.toContain("Share meeting tab");
});

it("shows only browser guidance when speech recognition is missing", () => {
  vi.stubGlobal("window", {});
  const html = renderToStaticMarkup(<StartCard {...props} source="mic" />);
  expect(html).toContain("Open Nabeh in Chrome or Edge.");
  expect(html).not.toContain("<form");
  expect(html).not.toContain("<button");
});

it("lets Screenpipe users start without browser speech recognition", () => {
  vi.stubGlobal("window", {});
  const html = renderToStaticMarkup(<StartCard {...props} source="screenpipe" />);
  expect(html).toContain(">Start</button>");
  expect(html).not.toContain("Zoom or Teams");
  expect(html).not.toContain("Share meeting tab");
});
