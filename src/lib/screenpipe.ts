/** Minimal Screenpipe (http://127.0.0.1:3030) client: audio transcript polling, speaker tagging, device listing. */

export const SCREENPIPE_URL = "http://127.0.0.1:3030";
export const SCREENPIPE_TOKEN_ERROR = "Screenpipe needs its API token — paste it in Settings.";

/** Screenpipe's optional API token (Screenpipe → Settings → Privacy → API security). */
const auth = (token?: string) => (token ? { Authorization: `Bearer ${token}` } : undefined);

export type Speaker = "You" | "Other" | null;

export interface TranscriptLine {
  key: string;
  timestamp: string;
  text: string;
  device: string;
  speaker: Speaker;
}

interface RawAudioItem {
  type?: string;
  content?: {
    chunk_id?: number;
    transcription?: string;
    timestamp?: string;
    offset_index?: number;
    device_name?: string;
    device_type?: string;
    is_input_device?: boolean;
  };
}

/** Input (microphone) -> [You], Output (system/speaker audio from the call app) -> [Other], unknown -> untagged. */
export function tagSpeaker(c: NonNullable<RawAudioItem["content"]>): Speaker {
  if (typeof c.is_input_device === "boolean") return c.is_input_device ? "You" : "Other";
  const t = (c.device_type ?? "").toLowerCase();
  if (t === "input") return "You";
  if (t === "output") return "Other";
  const n = (c.device_name ?? "").toLowerCase();
  if (n.includes("(input)")) return "You";
  if (n.includes("(output)")) return "Other";
  return null;
}

export function formatLines(lines: TranscriptLine[]): string {
  return lines.map((l) => (l.speaker ? `[${l.speaker}] ${l.text}` : l.text)).join("\n");
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${SCREENPIPE_URL}/health`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Rolling-cursor poller. Fetches every audio segment since the cursor, dedupes by chunk/offset
 * (segments sharing the cursor timestamp are re-fetched but never re-emitted), and advances the cursor.
 */
export class ScreenpipePoller {
  private cursor: string;
  private seen = new Set<string>();

  constructor(startIso = new Date().toISOString()) {
    this.cursor = startIso;
  }

  async poll(deviceFilter?: string, token?: string): Promise<TranscriptLine[]> {
    const PAGE = 200;
    const items: RawAudioItem[] = [];
    for (let offset = 0; offset < PAGE * 5; offset += PAGE) {
      const params = new URLSearchParams({ content_type: "audio", start_time: this.cursor, limit: String(PAGE), offset: String(offset) });
      const res = await fetch(`${SCREENPIPE_URL}/search?${params}`, { cache: "no-store", headers: auth(token), signal: AbortSignal.timeout(5000) });
      if (res.status === 401 || res.status === 403) throw new Error(SCREENPIPE_TOKEN_ERROR);
      if (!res.ok) throw new Error(`Screenpipe ${res.status}`);
      const page = ((await res.json()) as { data?: RawAudioItem[] }).data ?? [];
      items.push(...page);
      if (page.length < PAGE) break;
    }

    const lines: TranscriptLine[] = [];
    let newest = Date.parse(this.cursor);
    for (const item of items) {
      const c = item.content;
      if (!c?.transcription?.trim() || !c.timestamp) continue;
      const ts = Date.parse(c.timestamp);
      if (ts > newest) newest = ts;
      if (deviceFilter && c.device_name !== deviceFilter) continue; // filter before marking seen
      const key = `${c.chunk_id ?? c.timestamp}:${c.offset_index ?? 0}:${c.device_name ?? ""}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      lines.push({ key, timestamp: c.timestamp, text: c.transcription.trim(), device: c.device_name ?? "", speaker: tagSpeaker(c) });
    }
    lines.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    // Advance the cursor but keep a 15s overlap so late-arriving segments are still caught; `seen` dedupes.
    this.cursor = new Date(Math.max(Date.parse(this.cursor), newest - 15_000)).toISOString();
    if (this.seen.size > 5000) this.seen = new Set([...this.seen].slice(-2000));
    return lines;
  }
}

/** Audio devices: Screenpipe's /audio/list, falling back to device names seen in the last hour of audio. */
export async function listAudioDevices(token?: string): Promise<string[]> {
  try {
    const res = await fetch(`${SCREENPIPE_URL}/audio/list`, { cache: "no-store", headers: auth(token), signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const list = (await res.json()) as Array<{ name?: string } | string>;
      const names = list.map((d) => (typeof d === "string" ? d : d.name ?? "")).filter(Boolean);
      if (names.length) return names;
    }
  } catch {
    /* fall through */
  }
  try {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const res = await fetch(`${SCREENPIPE_URL}/search?content_type=audio&limit=100&start_time=${since}`, { cache: "no-store", headers: auth(token) });
    const json = (await res.json()) as { data?: RawAudioItem[] };
    return [...new Set((json.data ?? []).map((i) => i.content?.device_name ?? "").filter(Boolean))];
  } catch {
    return [];
  }
}

/** Realistic sample dialogue for the "Simulate Transcript" test mode. */
export const SIMULATED_DIALOGUE: Array<[Exclude<Speaker, null>, string]> = [
  ["Other", "Thanks for jumping on. So we've been evaluating a few vendors for the analytics rollout."],
  ["You", "Great, happy to walk through how we'd approach it for your team."],
  ["Other", "Our main concern honestly is the migration timeline, we tried this last year and it kind of stalled."],
  ["You", "Understood. What caused it to stall last time?"],
  ["Other", "Mostly data quality stuff, and some internal politics, you know how it is."],
  ["You", "Right. So on our side we usually do a two-week discovery phase first, then we map the pipelines, then we do the pilot with one department, then we expand, and the expansion phase usually depends a lot on how the pilot goes and who the stakeholders are and what their reporting needs look like."],
  ["Other", "Okay. What does pricing look like for around 250 seats?"],
  ["You", "I think it's somewhere around forty dollars a seat, but let me double check."],
  ["Other", "And is SSO included in that, or is that an add-on?"],
  ["Other", "We'd also need it to integrate with Snowflake. That's non-negotiable for us."],
  ["You", "Yes, Snowflake is a native connector."],
  ["Other", "Good. Let's say we want a pilot live by end of Q1. Is that realistic?"],
  ["You", "That should work if we kick off discovery in the next two weeks."],
  ["Other", "Okay, can you send over a proposal by Friday? I'll loop in Priya from data engineering."],
  ["You", "Absolutely, I'll send the proposal Friday and set up a call with Priya next week."],
  ["Other", "Perfect. One more thing, our security team will want the SOC 2 report."],
];
