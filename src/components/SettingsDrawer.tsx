"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Copy, Download, MonitorUp, RotateCcw, X } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { listAudioDevices } from "@/lib/screenpipe";
import type { Provider, Settings, Source } from "@/hooks/useWhisperLoop";

const PROVIDERS: { id: Provider; label: string }[] = [
  { id: "ollama", label: "Ollama (Local)" },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "openrouter", label: "OpenRouter" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  dark: boolean;
  settings: Settings;
  setSettings: (fn: (s: Settings) => Settings) => void;
  context: string;
  setContext: (v: string) => void;
  markdown: string;
  onDownload: () => void;
  onNewMeeting: () => void;
  sharing: boolean;
  onShareTab: () => void;
  statusLine: string;
  statusError: boolean;
  activityLines: string[];
}

export default function SettingsDrawer(p: Props) {
  const [devices, setDevices] = useState<string[]>([]);
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");
  const [languageDraft, setLanguageDraft] = useState(p.settings.lang);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!p.open) return;
    closeRef.current?.focus();
    const returnTo = p.returnFocusRef;
    return () => returnTo.current?.focus();
  }, [p.open, p.returnFocusRef]);

  useEffect(() => {
    if (p.open && p.settings.source === "screenpipe") listAudioDevices(p.settings.screenpipeToken || undefined).then(setDevices);
  }, [p.open, p.settings.source, p.settings.screenpipeToken]);

  const s = p.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => p.setSettings((prev) => ({ ...prev, [k]: v }));

  useEffect(() => setLanguageDraft(s.lang), [s.lang]);

  const saveLanguage = () => {
    const lang = languageDraft.trim();
    setLanguageDraft(lang);
    if (lang !== s.lang) set("lang", lang);
  };

  const panel = p.dark ? "bg-[#111113] text-[#FAFAFA] border-white/10" : "bg-white text-[#18181B] border-black/10";
  const field = `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500/30 ${
    p.dark ? "bg-white/5 border-white/10" : "bg-black/[0.02] border-black/10"
  }`;
  const label = "block text-xs font-medium uppercase tracking-wider opacity-50 mb-2";
  const btn = `inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-80 ${
    p.dark ? "border-white/15" : "border-black/15"
  }`;

  return (
    <AnimatePresence>
      {p.open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={p.onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col gap-8 overflow-y-auto border-l p-6 shadow-2xl ${panel}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm opacity-60">Ctrl/⌘ + . to close</span>
              <button ref={closeRef} onClick={p.onClose} aria-label="Close" className="opacity-50 hover:opacity-100">
                <X size={18} />
              </button>
            </div>

            <section>
              <label className={label}>Status</label>
              <div className={`${field} space-y-1 leading-relaxed`}>
                <div className={p.statusError ? "text-amber-500" : ""}>{p.statusLine}</div>
                {p.activityLines.map((l) => (
                  <div key={l} className="text-xs opacity-60">
                    {l}
                  </div>
                ))}
              </div>
            </section>

            <section>
              <label className={label}>Pre-meeting context</label>
              <textarea
                className={`${field} h-32 resize-y`}
                placeholder="What's this meeting about? Goals, agenda, names, numbers you must not forget…"
                value={p.context}
                onChange={(e) => p.setContext(e.target.value)}
              />
            </section>

            <section>
              <label className={label}>Live notes</label>
              <pre className={`${field} max-h-64 overflow-y-auto whitespace-pre-wrap font-sans leading-relaxed`}>{p.markdown}</pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  className={btn}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(p.markdown);
                      setCopied("ok");
                    } catch {
                      setCopied("failed");
                    }
                    setTimeout(() => setCopied("idle"), 1200);
                  }}
                >
                  <Copy size={13} /> {copied === "ok" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}
                </button>
                <button className={btn} onClick={p.onDownload}>
                  <Download size={13} /> Download .md
                </button>
                <button
                  className={btn}
                  onClick={() => confirm("Export notes and start a new meeting?") && p.onNewMeeting()}
                >
                  <RotateCcw size={13} /> New Meeting (Export & Reset)
                </button>
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <label className={label}>Settings</label>

              <div>
                <span className="mb-1 block text-xs opacity-60">LLM provider</span>
                <select className={field} value={s.provider} onChange={(e) => set("provider", e.target.value as Provider)}>
                  {PROVIDERS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1 block text-xs opacity-60">Model</span>
                <input
                  className={field}
                  value={s.models[s.provider]}
                  onChange={(e) => { const v = e.target.value; p.setSettings((prev) => ({ ...prev, models: { ...prev.models, [prev.provider]: v } })); }}
                />
              </div>

              {s.provider === "ollama" ? (
                <div>
                  <span className="mb-1 block text-xs opacity-60">Ollama URL</span>
                  <input className={field} value={s.ollamaUrl} onChange={(e) => set("ollamaUrl", e.target.value)} />
                </div>
              ) : (
                <div>
                  <span className="mb-1 block text-xs opacity-60">API key (blank → .env.local)</span>
                  <input
                    type="password"
                    className={field}
                    value={s.apiKeys[s.provider] ?? ""}
                    onChange={(e) => { const v = e.target.value; p.setSettings((prev) => ({ ...prev, apiKeys: { ...prev.apiKeys, [prev.provider]: v } })); }}
                  />
                </div>
              )}

              <div>
                <span className="mb-1 block text-xs opacity-60">Check interval</span>
                <div className="flex gap-2">
                  {([20, 30] as const).map((n) => (
                    <button
                      key={n}
                      className={`${btn} ${s.intervalSec === n ? "border-emerald-500 text-emerald-500" : ""}`}
                      onClick={() => set("intervalSec", n)}
                    >
                      {n}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs opacity-60">Audio source</span>
                <select className={field} value={s.source} onChange={(e) => set("source", e.target.value as Source)}>
                  <option value="mic">Microphone (built-in, Chrome/Edge)</option>
                  <option value="screenpipe">Screenpipe (optional, separate app)</option>
                </select>
                {s.source === "mic" && (
                  <>
                    <label className="mt-3 block text-xs opacity-60" htmlFor="speech-language">
                      Speech recognition language (optional)
                    </label>
                    <input
                      id="speech-language"
                      className={field}
                      value={languageDraft}
                      onChange={(e) => setLanguageDraft(e.target.value)}
                      onBlur={saveLanguage}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          saveLanguage();
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="e.g. en-US, ar-EG, fr-FR"
                    />
                    <span className="mt-1 block text-xs opacity-50">
                      Leave blank to use your browser language. Use speakers instead of headphones so it can hear the other side of the call too.
                    </span>
                    <button className={`${btn} mt-3 ${p.sharing ? "border-emerald-500 text-emerald-500" : ""}`} onClick={p.onShareTab}>
                      <MonitorUp size={13} /> {p.sharing ? "Listening to shared tab" : "Share meeting tab"}
                    </button>
                    <span className="mt-1 block text-xs opacity-50">
                      With headphones, share the meeting tab and tick &quot;Share tab audio&quot; to hear the other side.
                    </span>
                  </>
                )}
              </div>

              {s.source === "screenpipe" && (
              <div>
                <span className="mb-1 block text-xs opacity-60">Screenpipe API token (optional)</span>
                <input
                  type="password"
                  className={field}
                  value={s.screenpipeToken}
                  onChange={(e) => set("screenpipeToken", e.target.value)}
                  placeholder="Screenpipe → Settings → Privacy → API security"
                />
              </div>
              )}

              {s.source === "screenpipe" && (
              <div>
                <span className="mb-1 block text-xs opacity-60">Audio device filter</span>
                <select className={field} value={s.device} onChange={(e) => set("device", e.target.value)}>
                  <option value="">All devices</option>
                  {devices.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              )}

              <label className="flex cursor-pointer items-center justify-between text-sm">
                <span>Simulate transcript</span>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-500"
                  checked={s.simulate}
                  onChange={(e) => set("simulate", e.target.checked)}
                />
              </label>
            </section>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
