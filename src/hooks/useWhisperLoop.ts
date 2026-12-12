"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MicListener, TAB_UNSUPPORTED } from "@/lib/mic";
import { checkHealth, formatLines, SCREENPIPE_TOKEN_ERROR, ScreenpipePoller, SIMULATED_DIALOGUE, type TranscriptLine } from "@/lib/screenpipe";

export type Provider = "ollama" | "openai" | "anthropic" | "openrouter";
export type Source = "mic" | "screenpipe";

export interface Settings {
  provider: Provider;
  models: Record<Provider, string>;
  apiKeys: Partial<Record<Provider, string>>;
  ollamaUrl: string;
  source: Source;
  intervalSec: 20 | 30;
  device: string;
  screenpipeToken: string;
  lang: string;
  simulate: boolean;
}

export interface Notes {
  points: string[];
  decisions: string[];
  actions: string[];
}

export type Status = { kind: "live" } | { kind: "paused" } | { kind: "error"; reason: string };

export interface Activity {
  lastCheck: number | null; // ms timestamp of the last poll
  heard: number; // words heard this meeting
  thinking: boolean; // LLM request in flight
  savedAt: number | null; // last successful write of notes/current-meeting.md
  notesCount: number;
}

export interface Whisper {
  id: number;
  text: string;
}

const DEFAULT_SETTINGS: Settings = {
  provider: "ollama",
  models: { ollama: "llama3.1", openai: "gpt-4o-mini", anthropic: "claude-haiku-5-5", openrouter: "openai/gpt-4o-mini" },
  apiKeys: {},
  ollamaUrl: "http://localhost:11434",
  source: "mic",
  intervalSec: 30,
  device: "",
  screenpipeToken: "",
  lang: "",
  simulate: false,
};

const EMPTY_NOTES: Notes = { points: [], decisions: [], actions: [] };
const FADE_MS = 20_000;
const WINDOW_LINES = 30;
const K = { settings: "nabeh.settings", session: "nabeh.session" };

interface Session {
  startedAt: string;
  context: string;
  notes: Notes;
  whispers: string[];
}

const newSession = (): Session => ({ startedAt: new Date().toISOString(), context: "", notes: EMPTY_NOTES, whispers: [] });

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function notesToMarkdown(s: Pick<Session, "startedAt" | "notes">): string {
  const d = new Date(s.startedAt);
  const section = (title: string, items: string[], prefix = "- ") =>
    `## ${title}\n\n${items.length ? items.map((i) => prefix + i).join("\n") : "_None yet._"}\n`;
  return [
    `# Meeting Notes — ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}\n`,
    section("Key Points", s.notes.points),
    section("Decisions", s.notes.decisions),
    section("Action Items", s.notes.actions, "- [ ] "),
  ].join("\n");
}

/** Append-only, case-insensitive de-duplicated merge of LLM deltas. */
function mergeNotes(n: Notes, u: { new_points: string[]; decisions: string[]; action_items: string[] }): Notes {
  const add = (base: string[], extra: string[]) => {
    const seen = new Set(base.map((x) => x.toLowerCase()));
    return [...base, ...extra.filter((x) => !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()))];
  };
  return { points: add(n.points, u.new_points), decisions: add(n.decisions, u.decisions), actions: add(n.actions, u.action_items) };
}

/** Compressed running summary for the prompt: recent points plus every decision/action. */
function compressSummary(n: Notes): string {
  return [
    n.points.slice(-12).map((p) => `- ${p}`).join("\n"),
    n.decisions.length ? `Decisions:\n${n.decisions.map((d) => `- ${d}`).join("\n")}` : "",
    n.actions.length ? `Action items:\n${n.actions.map((a) => `- ${a}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

// Serialized so an older write can never land after a newer one.
let writeChain: Promise<unknown> = Promise.resolve();
function writeNotesFile(markdown: string, onSaved?: () => void) {
  writeChain = writeChain
    .then(() => fetch("/api/whisper", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ writeNotes: markdown }) }))
    .then((r) => r.ok && onSaved?.())
    .catch(() => {});
}

/** Earlier lines give the LLM context; only lines after the marker are new since the last call. */
function formatTranscript(lines: TranscriptLine[], fresh: number): string {
  const old = lines.slice(0, lines.length - fresh);
  const nw = lines.slice(lines.length - fresh);
  return [old.length ? `(earlier, already processed)\n${formatLines(old)}` : "", `(new since last check)\n${formatLines(nw)}`]
    .filter(Boolean)
    .join("\n\n");
}

export function useWhisperLoop() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [session, setSession] = useState<Session>(newSession);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whisper, setWhisper] = useState<Whisper | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [sharing, setSharing] = useState(false); // a meeting tab is shared and its listener runs beside the mic
  const [tabError, setTabError] = useState<string | null>(null); // kept apart so the loop's own success doesn't clear it
  const [activity, setActivity] = useState<Omit<Activity, "notesCount">>({ lastCheck: null, heard: 0, thinking: false, savedAt: null });
  const markSaved = useCallback(() => setActivity((a) => ({ ...a, savedAt: Date.now() })), []);

  const settingsRef = useRef(settings);
  const sessionRef = useRef(session);
  const pausedRef = useRef(paused);
  const inFlight = useRef(false);
  const buffer = useRef<TranscriptLine[]>([]);
  const pending = useRef(0); // words received since the last successful LLM call
  const fresh = useRef(0); // buffer lines not yet processed by the LLM
  const epoch = useRef(0); // bumps on New Meeting so in-flight results from the old meeting are dropped
  const poller = useRef<ScreenpipePoller | null>(null);
  const mic = useRef<MicListener | null>(null);
  const tab = useRef<MicListener | null>(null);
  const simIndex = useRef(0);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  settingsRef.current = settings;
  sessionRef.current = session;
  pausedRef.current = paused;

  // Hydrate from localStorage (survives accidental refresh)
  useEffect(() => {
    const s = load(K.settings, DEFAULT_SETTINGS);
    setSettings({ ...s, models: { ...DEFAULT_SETTINGS.models, ...s.models } });
    setSession(load(K.session, newSession()));
    setHydrated(true);
  }, []);
  useEffect(() => void (hydrated && save(K.settings, settings)), [settings, hydrated]);
  useEffect(() => void (hydrated && save(K.session, session)), [session, hydrated]);

  const ingest = useCallback(async () => {
    const s = settingsRef.current;
    let lines: TranscriptLine[] = [];
    if (s.simulate) {
      for (let i = 0; i < 3; i++) {
        const [speaker, text] = SIMULATED_DIALOGUE[simIndex.current % SIMULATED_DIALOGUE.length];
        simIndex.current++;
        lines.push({ key: `sim-${simIndex.current}`, timestamp: new Date().toISOString(), text, device: "simulated", speaker });
      }
    } else if (s.source === "mic") {
      const listeners = [mic.current, tab.current].filter((l) => l !== null);
      if (!listeners.length) throw new Error("Microphone not started");
      const failed = listeners.find((l) => l.error);
      if (failed?.error) throw new Error(failed.error);
      const own = mic.current?.drain() ?? [];
      // With a tab shared, the mic hears only you (headphones), so tag it; otherwise it stays untagged.
      lines = [...(tab.current ? own.map((l) => ({ ...l, speaker: "You" as const })) : own), ...(tab.current?.drain() ?? [])];
    } else {
      poller.current ??= new ScreenpipePoller();
      try {
        lines = await poller.current.poll(s.device || undefined, s.screenpipeToken || undefined);
      } catch (e) {
        if (e instanceof Error && e.message === SCREENPIPE_TOKEN_ERROR) throw e;
        const healthy = await checkHealth();
        throw new Error(healthy ? "Screenpipe search failed" : "Screenpipe not reachable at 127.0.0.1:3030");
      }
    }
    buffer.current = [...buffer.current, ...lines].slice(-WINDOW_LINES);
    fresh.current = Math.min(fresh.current + lines.length, buffer.current.length);
    const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
    pending.current += words;
    setActivity((a) => ({ ...a, lastCheck: Date.now(), heard: a.heard + words }));
  }, []);

  const tick = useCallback(async () => {
    if (pausedRef.current || inFlight.current) return; // single-flight lock
    inFlight.current = true;
    const myEpoch = epoch.current;
    try {
      await ingest();
      if (pending.current === 0) {
        setError(null);
        return; // silence gate: no new words, no LLM call
      }
      const s = settingsRef.current;
      const sess = sessionRef.current;
      setActivity((a) => ({ ...a, thinking: true }));
      const res = await fetch("/api/whisper", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: s.provider,
          model: s.models[s.provider],
          apiKey: s.apiKeys[s.provider] || undefined,
          ollamaUrl: s.ollamaUrl,
          transcript: formatTranscript(buffer.current, fresh.current),
          context: sess.context,
          summary: compressSummary(sess.notes),
          recentWhispers: sess.whispers.slice(-5),
        }),
      });
      // A crash page, proxy error or captive portal is not JSON: put the error in the fallback
      // so a 200 with a non-JSON body is also reported instead of reaching mergeNotes as {}.
      const data = await res
        .json()
        .catch(() => ({ error: `LLM ${res.status}: response was not JSON` }));
      if (!res.ok || data.error) throw new Error(data.error || `LLM ${res.status}`);
      if (myEpoch !== epoch.current) return; // meeting was reset mid-flight

      // Consumed only on success, so a failed call retries the same words next tick.
      pending.current = 0;
      fresh.current = 0;
      setSession((prev) => {
        const next: Session = {
          ...prev,
          notes: mergeNotes(prev.notes, data.notes_update),
          whispers: data.whisper ? [...prev.whispers, data.whisper].slice(-20) : prev.whispers,
        };
        sessionRef.current = next;
        writeNotesFile(notesToMarkdown(next), markSaved);
        return next;
      });

      if (data.whisper) {
        setWhisper({ id: Date.now(), text: data.whisper });
        clearTimeout(fadeTimer.current);
        fadeTimer.current = setTimeout(() => setWhisper(null), FADE_MS);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      inFlight.current = false;
      setActivity((a) => ({ ...a, thinking: false }));
    }
  }, [ingest, markSaved]);

  const stopTab = useCallback(() => {
    tab.current?.stop();
    tab.current = null;
    setSharing(false);
  }, []);

  /** Listen to a shared meeting tab's audio (the other side). Stopping the share in the browser ends it. */
  const shareTab = useCallback(async () => {
    setTabError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) return setTabError(TAB_UNSUPPORTED);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    } catch {
      return; // picker cancelled
    }
    stream.getVideoTracks().forEach((t) => t.stop());
    const audio = stream.getAudioTracks()[0];
    if (!audio) return setTabError(TAB_UNSUPPORTED);
    stopTab();
    const t = new MicListener(settingsRef.current.lang, audio);
    t.start();
    if (t.error) {
      t.stop();
      return setTabError(t.error);
    }
    audio.addEventListener("ended", () => tab.current === t && stopTab());
    tab.current = t;
    setSharing(true);
  }, [stopTab]);

  useEffect(() => stopTab, [stopTab]);
  useEffect(() => void (paused && stopTab()), [paused, stopTab]); // pausing stops the share, like the mic

  // Reset ingestion only when the source changes.
  useEffect(() => {
    stopTab();
    setTabError(null);
    poller.current = !settings.simulate && settings.source === "screenpipe" ? new ScreenpipePoller() : null;
    buffer.current = [];
    pending.current = 0;
    fresh.current = 0;
  }, [settings.simulate, settings.source, stopTab]);

  // Browser mic runs only while live (stops when paused, simulated, or on Screenpipe).
  useEffect(() => {
    if (!hydrated || paused || settings.simulate || settings.source !== "mic") return;
    const m = new MicListener(settings.lang);
    mic.current = m;
    m.start();
    return () => {
      m.stop();
      if (mic.current === m) mic.current = null;
    };
  }, [hydrated, paused, settings.lang, settings.simulate, settings.source]);

  // Interval loop; changing the interval keeps the poller cursor and buffer intact.
  useEffect(() => {
    if (!hydrated) return;
    const first = setTimeout(tick, settings.simulate ? 1500 : 3000);
    const id = setInterval(tick, settings.intervalSec * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [hydrated, settings.intervalSec, settings.simulate, settings.source, tick]);

  useEffect(() => () => clearTimeout(fadeTimer.current), []);

  const problem = error ?? tabError;
  const status: Status = paused ? { kind: "paused" } : problem ? { kind: "error", reason: problem } : { kind: "live" };

  const setContext = (context: string) => setSession((s) => ({ ...s, context }));

  const markdown = notesToMarkdown(session);

  const downloadMarkdown = useCallback(() => {
    const blob = new Blob([markdown], { type: "text/markdown" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `meeting-${session.startedAt.slice(0, 16).replace(/[:T]/g, "-")}.md`;
    a.click();
    // Revoke later: some browsers cancel the download if the URL is gone at once.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [markdown, session.startedAt]);

  const newMeeting = useCallback(() => {
    downloadMarkdown();
    epoch.current++;
    const blank = newSession();
    sessionRef.current = blank;
    setSession(blank);
    buffer.current = [];
    pending.current = 0;
    fresh.current = 0;
    simIndex.current = 0;
    if (poller.current) poller.current = new ScreenpipePoller();
    clearTimeout(fadeTimer.current);
    setWhisper(null);
    setActivity({ lastCheck: null, heard: 0, thinking: false, savedAt: null });
    writeNotesFile(notesToMarkdown(blank), markSaved);
  }, [downloadMarkdown, markSaved]);

  return {
    settings,
    setSettings,
    status,
    activity: { ...activity, notesCount: session.notes.points.length + session.notes.decisions.length + session.notes.actions.length } as Activity,
    togglePaused: () => setPaused((p) => !p),
    whisper,
    context: session.context,
    setContext,
    markdown,
    downloadMarkdown,
    newMeeting,
    sharing,
    shareTab,
  };
}
