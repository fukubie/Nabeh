"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Moon, Settings2, Sun } from "lucide-react";
import { type DragEvent, useEffect, useRef, useState } from "react";
import KeyBox from "@/components/KeyBox";
import SettingsDrawer from "@/components/SettingsDrawer";
import StartCard from "@/components/StartCard";
import { useWhisperLoop } from "@/hooks/useWhisperLoop";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function Home() {
  const loop = useWhisperLoop();
  const [dark, setDark] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const gearRef = useRef<HTMLButtonElement>(null);

  // The head script sets data-theme before first paint; read that value back
  // instead of defaulting to false and repainting white.
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  // Persist only on a real toggle, so a theme taken from the system is not saved
  // and the user's own choice wins from then on.
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("nabeh.theme", next ? "dark" : "light");
    } catch {}
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ".") {
        e.preventDefault();
        setDrawer((d) => !d);
      } else if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { status, activity } = loop;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ago = (t: number | null) => {
    if (t==null) return "never";

    const secs = Math.max(0, Math.round((now - t) / 1000));
    
    if (secs >= 60) {
      return `${Math.floor(secs / 60)}m ago`;
    }
    return `${secs}s ago`;
  };

  // Ask for a key from "no model found" until a model call succeeds. The error alone can't
  // decide: a wrong key changes its text, and a silent check clears it without a call.
  const [askKey, setAskKey] = useState(false);
  const wasThinking = useRef(false);
  const reason = status.kind === "error" ? status.reason : "";
  useEffect(() => {
    if (/no ai model found/i.test(reason)) setAskKey(true);
    else if (status.kind === "live" && wasThinking.current && !activity.thinking) setAskKey(false);
    wasThinking.current = activity.thinking;
  }, [status.kind, reason, activity.thinking]);

  // Drop a .md/.txt agenda anywhere to fill the pre-meeting context.
  const [dropped, setDropped] = useState<string | null>(null);
  useEffect(() => {
    if (!dropped) return;
    const id = setTimeout(() => setDropped(null), 4000);
    return () => clearTimeout(id);
  }, [dropped]);
  const onDrop = async (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file || !(file.type.startsWith("text/") || /\.(md|txt)$/i.test(file.name))) return;
    loop.setContext(await file.text());
    setDropped(file.name);
  };

  // Quiet one-line hint shown only while the canvas has no whisper.
  const hint = dropped
    ? `Got it, I've read ${dropped}.`
    : status.kind === "paused"
      ? "Paused — click the dot to resume."
      : status.kind === "error"
        ? status.reason.includes("not reachable")
          ? "Screenpipe isn't running. Switch Audio source to Microphone in settings."
          : /no ai model found|screenpipe|microphone|browser|speech|tab audio|couldn't save notes/i.test(status.reason)
            ? status.reason
            : `Couldn't reach the model: ${status.reason}`
        : loop.meetingEnded
          ? "Meeting ended. Notes saved."
          : activity.thinking
          ? "Thinking…"
          : activity.heard === 0
            ? !loop.title && !loop.context.trim()
              ? "What's this meeting about? Press Ctrl/⌘ + . to tell me."
              : loop.settings.simulate
                ? "Simulating a meeting… first cue in a few seconds."
                : loop.settings.source === "mic"
                  ? "Listening through your microphone… cues will appear here once someone speaks."
                  : "Listening… cues will appear here once someone speaks."
            : `Listening · ${activity.heard} words heard · ${activity.notesCount} notes saved`;
  const dot =
    status.kind === "live"
      ? { color: "#34D399", title: "Listening — click to pause" }
      : status.kind === "paused"
        ? { color: "#A1A1AA", title: "Paused — click to resume" }
        : { color: "#F59E0B", title: status.reason };

  return (
    <MotionConfig reducedMotion="user">
    <main
      className="app-main relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      {loop.hydrated && !loop.started && (
        <StartCard
          title={loop.title}
          setTitle={loop.setTitle}
          context={loop.context}
          setContext={loop.setContext}
          source={loop.settings.source}
          error={status.kind === "error" ? status.reason : null}
          onStart={loop.start}
          onShareTab={loop.shareTab}
        />
      )}

      {/* Whisper */}
      <div hidden={!loop.started} className="max-w-2xl px-8 text-center" aria-live="polite">
        <AnimatePresence mode="wait">
          {loop.whisper && (
            <motion.p
              key={loop.whisper.id}
              className="text-3xl font-light leading-relaxed tracking-tight md:text-4xl"
              initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
              transition={{ duration: 1.1, ease: EASE }}
            >
              {loop.whisper.text}
            </motion.p>
          )}
          {loop.started && !loop.whisper && (
            <motion.p
              key={`hint-${hint}`}
              className="text-sm tracking-wide"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              {status.kind === "error" ? (
                <button
                  type="button"
                  onClick={() => setDrawer(true)}
                  title="Open Settings (Ctrl/⌘ + .)"
                  className="cursor-pointer text-center hover:underline"
                >
                  {hint}
                </button>
              ) : (
                hint
              )}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Outside the live region above, so a changing hint can't reset what was typed. */}
      {loop.started && askKey && (
        <KeyBox
          usingOllama={loop.settings.provider === "ollama"}
          onConnect={(provider, key) =>
            loop.setSettings((s) => ({ ...s, provider, apiKeys: { ...s.apiKeys, [provider]: key } }))
          }
        />
      )}

      {/* Status dot */}
      <button
        hidden={!loop.started}
        onClick={loop.togglePaused}
        title={dot.title}
        aria-label={dot.title}
        className="group absolute bottom-6 left-6 flex h-6 w-6 items-center justify-center"
      >
        <motion.span
          className="block h-2.5 w-2.5 rounded-full"
          animate={{
            backgroundColor: dot.color,
            scale: status.kind === "live" ? [1, 1.35, 1] : 1,
            opacity: status.kind === "live" ? [0.9, 0.5, 0.9] : 0.85,
          }}
          transition={{
            backgroundColor: { duration: 0.6, ease: EASE },
            scale: { duration: 3, repeat: status.kind === "live" ? Infinity : 0, ease: "easeInOut" },
            opacity: { duration: 3, repeat: status.kind === "live" ? Infinity : 0, ease: "easeInOut" },
          }}
        />
        <span
          className={`pointer-events-none absolute bottom-7 left-0 w-max max-w-xs rounded-md px-2 py-1 text-left text-xs leading-relaxed opacity-0 transition group-hover:opacity-100 ${
            status.kind === "error" ? "bg-amber-500/10 text-amber-600" : dark ? "bg-white/10" : "bg-black/5"
          }`}
        >
          {dot.title}
          <br />
          Last check {ago(activity.lastCheck)} · {activity.heard} words · notes saved {ago(activity.savedAt)}
        </span>
      </button>

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className={`absolute right-6 top-6 flex h-7 w-14 items-center rounded-full border p-1 opacity-30 transition-opacity hover:opacity-100 ${
          dark ? "justify-end border-white/20" : "justify-start border-black/15"
        }`}
      >
        <motion.span
          layout
          layoutId="theme-knob"
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className="flex h-5 w-5 items-center justify-center rounded-full"
          style={{ backgroundColor: "var(--fg)", color: "var(--bg)" }}
        >
          {dark ? <Moon size={11} /> : <Sun size={11} />}
        </motion.span>
      </button>

      {/* Settings trigger */}
      <button
        ref={gearRef}
        onClick={() => setDrawer(true)}
        aria-label="Settings (Ctrl/⌘ + .)"
        title="Settings (Ctrl/⌘ + .)"
        className="absolute right-24 top-6 flex h-7 w-7 items-center justify-center opacity-30 transition-opacity hover:opacity-100"
      >
        <Settings2 size={17} />
      </button>

      <SettingsDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        returnFocusRef={gearRef}
        dark={dark}
        settings={loop.settings}
        setSettings={loop.setSettings}
        context={loop.context}
        setContext={loop.setContext}
        markdown={loop.markdown}
        onDownload={loop.downloadMarkdown}
        onNewMeeting={() => {
          loop.newMeeting();
          setDrawer(false);
        }}
        statusLine={loop.started || status.kind === "error" ? dot.title : "Waiting to start"}
        statusError={status.kind === "error"}
        tabShared={loop.tabShared}
        onShareTab={loop.shareTab}
        onStopTab={loop.stopTab}
        activityLines={[
          `Source: ${loop.settings.simulate ? "Simulated transcript" : loop.settings.source === "mic" ? (loop.tabShared ? "Browser microphone + shared meeting tab" : "Browser microphone") : "Screenpipe (127.0.0.1:3030)"}`,
          `Model: ${loop.settings.provider} · ${loop.settings.models[loop.settings.provider]}${activity.thinking ? " · thinking…" : ""}`,
          `Last check ${ago(activity.lastCheck)} · ${activity.heard} words heard`,
          `${activity.notesCount} notes · saved to current-meeting.md ${ago(activity.savedAt)}`,
        ]}
      />
    </main>
    </MotionConfig>
  );
}
