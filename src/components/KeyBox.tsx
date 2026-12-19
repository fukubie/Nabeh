"use client";

import { useState } from "react";
import { PROVIDERS } from "@/components/SettingsDrawer";
import { field } from "@/components/StartCard";
import type { Provider } from "@/hooks/useWhisperLoop";

interface Props {
  usingOllama: boolean;
  onConnect: (provider: Provider, key: string) => void;
}

export default function KeyBox({ usingOllama, onConnect }: Props) {
  const [provider, setProvider] = useState<Provider>("openai");
  const [key, setKey] = useState("");

  return (
    <form
      className="flex w-full max-w-md flex-col gap-5 overflow-y-auto px-8 py-6 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (key.trim()) onConnect(provider, key.trim());
      }}
    >
      <label className="font-medium">
        AI provider
        <select className={`${field} bg-(--bg)`} value={provider} onChange={(e) => setProvider(e.target.value as Provider)}>
          {PROVIDERS.filter((x) => x.id !== "ollama").map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <label className="font-medium">
        API key
        <input type="password" autoComplete="off" required className={field} value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <button type="submit" className="cursor-pointer rounded-lg bg-(--fg) px-3 py-2.5 font-medium text-(--bg) hover:opacity-80">
        Connect
      </button>
      {usingOllama && <p className="text-center text-xs opacity-70">Use Ollama instead? Start it and Nabeh connects by itself.</p>}
    </form>
  );
}
