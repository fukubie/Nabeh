/**
 * Built-in audio source: the browser's own speech recognition (Chrome / Edge), no install needed.
 * It hears whatever the microphone hears, so with speakers on it picks up both sides of the call;
 * with headphones it only hears you. Lines are untagged because a single mic stream is mixed.
 * Given a shared tab's audio track instead, it hears only that tab (the other side), tagged [Other].
 */
import type { TranscriptLine } from "./screenpipe";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Recognition = any;

export const TAB_UNSUPPORTED = "This browser can't listen to a tab yet — use speakers instead.";

export function micSupported(): boolean {
  return typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export class MicListener {
  private rec: Recognition | null = null;
  private queue: TranscriptLine[] = [];
  private running = false;
  private n = 0;
  error: string | null = null;

  constructor(
    private lang = "",
    private track?: MediaStreamTrack,
  ) {}

  start() {
    if (this.running) return;
    if (!micSupported()) {
      this.error = this.track ? TAB_UNSUPPORTED : "This browser can't transcribe speech — open the app in Chrome or Edge.";
      return;
    }
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec: Recognition = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    const language = this.lang || navigator.language || "en-US";
    rec.lang = language;
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r.isFinal ? String(r[0]?.transcript ?? "").trim() : "";
        if (text) {
          const line = this.track
            ? { key: `tab-${++this.n}`, device: "tab", speaker: "Other" as const }
            : { key: `mic-${++this.n}`, device: "microphone", speaker: null };
          this.queue.push({ ...line, timestamp: new Date().toISOString(), text });
        }
      }
    };
    rec.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        this.error = "Microphone is blocked — click the mic/lock icon in the address bar and allow it, then reload.";
        this.running = false;
      } else if (e.error === "audio-capture") {
        this.error = "No microphone found — plug one in or pick one in your system sound settings.";
      } else if (e.error === "language-not-supported") {
        this.error = `Speech language '${language}' isn't supported. Check the code in Settings.`;
        this.running = false;
      } else if (e.error === "network") {
        this.error = "Speech recognition needs an internet connection in Chrome. Check your connection, or use Screenpipe.";
      }
      // "no-speech", "aborted": harmless, onend will restart
    };
    rec.onstart = () => {
      this.error = null;
    };
    rec.onend = () => {
      if (this.running) setTimeout(() => this.running && this.safeStart(), 300); // Chrome stops every ~60s; keep going
    };
    this.rec = rec;
    this.running = true;
    if (!this.safeStart() && this.track) {
      this.error = TAB_UNSUPPORTED;
      this.stop();
    }
  }

  /** start(track) is newer than TypeScript's DOM types (rec is untyped); browsers without it throw. */
  private safeStart(): boolean {
    try {
      if (this.track) this.rec?.start(this.track);
      else this.rec?.start();
      return true;
    } catch {
      return false; // already started, or start(track) unsupported
    }
  }

  stop() {
    this.running = false;
    try {
      this.rec?.abort();
    } catch {
      /* ignore */
    }
    this.rec = null;
    this.track?.stop();
  }

  drain(): TranscriptLine[] {
    const out = this.queue;
    this.queue = [];
    return out;
  }
}
