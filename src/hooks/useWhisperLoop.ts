"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MicListener, micSupported, TAB_UNSUPPORTED } from "@/lib/mic";
import { mergeNotes, notesToMarkdown, type Notes } from "@/lib/notes";
import { isOpeningCall } from "@/lib/opening";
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
  started: boolean;
  startedAt: string;
  context: string;
  notes: Notes;
  whispers: string[];
  title: string;
  beforeSim?: Pick<Session, "notes" | "whispers">; // what to go back to when Simulate is turned off
}

const newSession = (): Session => ({
  started: false,
  startedAt: new Date().toISOString(),
  title: "",
  context: "",
  notes: EMPTY_NOTES,
  whispers: [],
});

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
function writeNotesFile(markdown: string, onSaved?: () => void, onFailed?: () => void) {
  writeChain = writeChain
    .then(() => fetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ markdown }) }))
    .then((r) => (r.ok ? onSaved?.() : onFailed?.()))
    .catch(() => onFailed?.());
}

const SAVE_ERROR = "Couldn't save notes to notes/current-meeting.md. Use Download to keep a copy.";
/** Clears an error but keeps the save error: only a successful save may clear that. */
const keepSaveError = (e: string | null) => (e === SAVE_ERROR ? e : null);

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
  const [activity, setActivity] = useState<Omit<Activity, "notesCount">>({ lastCheck: null, heard: 0, thinking: false, savedAt: null });
  const markSaved = useCallback(() => {
    setActivity((a) => ({ ...a, savedAt: Date.now() }));
    setError((e) => (e === SAVE_ERROR ? null : e));
  }, []);
  const markSaveFailed = useCallback(() => setError(SAVE_ERROR), []);

  const settingsRef = useRef(settings);
  const sessionRef = useRef(session);
  const pausedRef = useRef(paused);
  const inFlight = useRef(false);
  const buffer = useRef<TranscriptLine[]>([]);
  const pending = useRef(0); // words received since the last successful LLM call
  const fresh = useRef(0); // buffer lines not yet processed by the LLM
  const epoch = useRef(0); // bumps on New Meeting and when Simulate ends, so in-flight results from before are dropped
  const called = useRef(false); // an LLM call was made this meeting (the opening whisper fires at most once)
  const poller = useRef<ScreenpipePoller | null>(null);
  const mic = useRef<MicListener | null>(null);
  const tab = useRef<MicListener | null>(null);
  const [tabTrack, setTabTrack] = useState<MediaStreamTrack | null>(null);
  const [meetingEnded, setMeetingEnded] = useState(false);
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

  const ingest = useCallback(async (myEpoch: number) => {
    const s = settingsRef.current;
    let lines: TranscriptLine[] = [];
    if (s.simulate) {
      for (let i = 0; i < 3; i++) {
        const [speaker, text] = SIMULATED_DIALOGUE[simIndex.current % SIMULATED_DIALOGUE.length];
        simIndex.current++;
        lines.push({ key: `sim-${simIndex.current}`, timestamp: new Date().toISOString(), text, device: "simulated", speaker });
      }
    } else if (s.source === "mic") {
      if (!mic.current) throw new Error("Microphone not started");
      if (mic.current.error) throw new Error(mic.current.error);
      const t = tab.current;
      if (t?.error) {
        setTabTrack(null); // tab failed: drop it and release the track
        throw new Error(t.error);
      }
      lines = mic.current.drain();
      // With a tab shared, the mic hears you and the tab the other side.
      if (t) lines = [...lines.map((l) => ({ ...l, speaker: "You" as const })), ...t.drain()];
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
    if (myEpoch !== epoch.current) return; // Screenpipe may have finished after New Meeting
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
      await ingest(myEpoch);
      if (myEpoch !== epoch.current) return;
      const s = settingsRef.current;
      const sess = sessionRef.current;
      // Opening whisper: the first call of a meeting may go out in silence if there is pre-meeting context.
      const opening = isOpeningCall(called.current, pending.current, sess.whispers.length, sess.context);
      if (pending.current === 0 && !opening) {
        setError(keepSaveError);
        return; // silence gate: no new words, no LLM call
      }
      called.current = true; // set before the call so an error or empty whisper can't repeat the opening
      setActivity((a) => ({ ...a, thinking: true }));
      const res = await fetch("/api/whisper", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: s.provider,
          model: s.models[s.provider],
          apiKey: s.apiKeys[s.provider] || undefined,
          ollamaUrl: s.ollamaUrl,
          transcript: opening ? "" : formatTranscript(buffer.current, fresh.current),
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
          beforeSim: s.simulate ? (prev.beforeSim ?? { notes: prev.notes, whispers: prev.whispers }) : undefined,
        };
        sessionRef.current = next;
        writeNotesFile(notesToMarkdown(next), markSaved, markSaveFailed);
        return next;
      });

      if (data.whisper) {
        setWhisper({ id: Date.now(), text: data.whisper });
        clearTimeout(fadeTimer.current);
        fadeTimer.current = setTimeout(() => setWhisper(null), FADE_MS);
      }
      setError(keepSaveError);
    } catch (e) {
      if (myEpoch === epoch.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      inFlight.current = false;
      setActivity((a) => ({ ...a, thinking: false }));
    }
  }, [ingest, markSaved, markSaveFailed]);

  const started = session.started || settings.simulate;

  // Start the Screenpipe cursor at the meeting start, never while the card is open.
  useEffect(() => {
    poller.current = started && !settings.simulate && settings.source === "screenpipe" ? new ScreenpipePoller() : null;
    buffer.current = [];
    pending.current = 0;
    fresh.current = 0;
  }, [started, settings.simulate, settings.source]);

  // Browser mic runs only while live (stops when paused, simulated, or on Screenpipe).
  useEffect(() => {
    if (!started || paused || settings.simulate || settings.source !== "mic") return;
    const m = new MicListener(settings.lang);
    mic.current = m;
    m.start();
    return () => {
      m.stop();
      if (mic.current === m) mic.current = null;
    };
  }, [started, paused, settings.lang, settings.simulate, settings.source]);

  const stopTab = useCallback(() => setTabTrack(null), []);

  // Shared tab: its own recognition runs beside the mic.
  useEffect(() => {
    if (!started || !tabTrack || paused || settings.simulate || settings.source !== "mic") return;
    const m = new MicListener(settings.lang, tabTrack);
    m.start();
    if (m.error) {
      setError(m.error);
      stopTab();
      return;
    }
    tab.current = m;
    return () => {
      m.stop();
      if (tab.current === m) tab.current = null;
    };
  }, [started, paused, settings.lang, settings.simulate, settings.source, stopTab, tabTrack]);

  // Stop sharing on Screenpipe or simulate; release the old track whenever it changes or on unmount.
  useEffect(() => {
    if (settings.simulate || settings.source !== "mic") stopTab();
  }, [settings.simulate, settings.source, stopTab]);
  useEffect(() => () => tabTrack?.stop(), [tabTrack]);

  // The shared tab is the meeting: when it ends, stop listening to it and save the notes once more.
  const endMeeting = useCallback(() => {
    stopTab();
    writeNotesFile(notesToMarkdown(sessionRef.current), () => {
      markSaved();
      setMeetingEnded(true);
    }, markSaveFailed);
  }, [markSaved, markSaveFailed, stopTab]);

  const start = useCallback(() => {
    const current = sessionRef.current;
    if (current.started) return;
    const next = { ...current, started: true, startedAt: new Date().toISOString(), title: current.title.trim() };
    setSession(next);
    setPaused(false);
    setError(keepSaveError);
    writeNotesFile(notesToMarkdown(next), markSaved, markSaveFailed);
  }, [markSaved, markSaveFailed]);

  const shareTab = useCallback(async () => {
    if (!micSupported() || !navigator.mediaDevices?.getDisplayMedia) return setError(TAB_UNSUPPORTED);
    const myEpoch = epoch.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    } catch {
      return; // picker cancelled
    }
    if (myEpoch !== epoch.current || settingsRef.current.simulate || settingsRef.current.source !== "mic") {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    stream.getVideoTracks().forEach((t) => t.stop());
    const track = stream.getAudioTracks()[0];
    if (!track) return setError("No tab audio was shared — share the tab again with “Share tab audio” ticked.");
    track.addEventListener("ended", endMeeting); // user clicked "Stop sharing" or closed the tab
    setError(keepSaveError);
    setMeetingEnded(false);
    setTabTrack(track);
    start();
  }, [endMeeting, start]);

  // Interval loop; changing the interval keeps the poller cursor and buffer intact.
  useEffect(() => {
    if (!started) return;
    const first = setTimeout(tick, settings.simulate ? 1500 : 3000);
    const id = setInterval(tick, settings.intervalSec * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [started, settings.intervalSec, settings.simulate, settings.source, tick]);

  useEffect(() => () => clearTimeout(fadeTimer.current), []);

  const status: Status = paused ? { kind: "paused" } : error ? { kind: "error", reason: error } : { kind: "live" };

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

  // Shared by New Meeting and the end of a simulation: drop any reply on its way, the tip on screen and the counters.
  const resetLoop = useCallback(() => {
    epoch.current++;
    called.current = false;
    simIndex.current = 0;
    clearTimeout(fadeTimer.current);
    setWhisper(null);
    setActivity({ lastCheck: null, heard: 0, thinking: false, savedAt: null });
  }, []);

  // Runs on the user's click, not in an effect, so loading saved settings can't look like "turned off".
  const changeSettings = (update: (s: Settings) => Settings) => {
    setSettings(update);
    if (!settings.simulate || update(settings).simulate) return;
    const { beforeSim, ...current } = sessionRef.current;
    if (!beforeSim && simIndex.current === 0) return; // nothing was simulated
    resetLoop();
    const next = { ...current, ...beforeSim };
    sessionRef.current = next;
    setSession(next);
    setError(keepSaveError);
    writeNotesFile(notesToMarkdown(next), markSaved, markSaveFailed);
  };

  const newMeeting = useCallback(() => {
    downloadMarkdown();
    resetLoop();
    const blank = newSession();
    sessionRef.current = blank;
    setSession(blank);
    buffer.current = [];
    pending.current = 0;
    fresh.current = 0;
    stopTab();
    setPaused(false);
    setError(null);
    setMeetingEnded(false);
    writeNotesFile(notesToMarkdown(blank), markSaved, markSaveFailed);
  }, [downloadMarkdown, markSaved, markSaveFailed, resetLoop, stopTab]);

  return {
    hydrated,
    started,
    start,
    title: session.title,
    setTitle: (title: string) => setSession((s) => ({ ...s, title })),
    settings,
    setSettings: changeSettings,
    status,
    activity: { ...activity, notesCount: session.notes.points.length + session.notes.decisions.length + session.notes.actions.length } as Activity,
    togglePaused: () => setPaused((p) => !p),
    tabShared: !!tabTrack,
    meetingEnded,
    shareTab,
    stopTab,
    whisper,
    context: session.context,
    setContext,
    markdown,
    downloadMarkdown,
    newMeeting,
  };
}
