"use client";

import { useEffect, useRef } from "react";
import type { Source } from "@/hooks/useWhisperLoop";
import { micSupported } from "@/lib/mic";

interface Props {
  title: string;
  setTitle: (title: string) => void;
  context: string;
  setContext: (context: string) => void;
  source: Source;
  error: string | null;
  onStart: () => void;
  onShareTab: () => void;
}

export const field = "mt-2 block w-full rounded-lg border border-current/20 px-3 py-2 font-normal focus:outline-offset-2";

export default function StartCard(p: Props) {
  const name = useRef<HTMLInputElement>(null);
  useEffect(() => name.current?.focus(), []);

  const mic = p.source === "mic";
  if (mic && !micSupported()) return <p className="text-sm">Open Nabeh in Chrome or Edge.</p>;
  const canShare = mic && !!navigator.mediaDevices?.getDisplayMedia;

  return (
    <form
      className="flex max-h-full w-full max-w-md flex-col gap-5 overflow-y-auto px-8 py-20 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (canShare) p.onShareTab();
        else p.onStart();
      }}
    >
      <label className="font-medium">
        What's this meeting?
        <input ref={name} className={field} placeholder="Weekly sync" value={p.title} onChange={(e) => p.setTitle(e.target.value)} />
      </label>
      <label className="font-medium">
        Anything to remember?
        <textarea className={field} rows={3} value={p.context} onChange={(e) => p.setContext(e.target.value)} />
      </label>
      {p.error && <p role="alert">{p.error}</p>}
      <button type="submit" className="cursor-pointer rounded-lg bg-(--fg) px-3 py-2.5 font-medium text-(--bg) hover:opacity-80">
        {canShare ? "Share meeting tab and start" : "Start"}
      </button>
      {canShare ? (
        <>
          <p className="text-center text-xs opacity-70">Call in Zoom or Teams? Join it in your browser, then share that tab.</p>
          <button type="button" className="cursor-pointer self-center hover:underline" onClick={p.onStart}>
            Use microphone only
          </button>
        </>
      ) : mic && (
        <p className="text-center text-xs opacity-70">Tab sharing needs Chrome or Edge on a computer.</p>
      )}
    </form>
  );
}
