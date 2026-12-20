import { promises as fs } from "fs";
import path from "path";

import { isCrossOrigin } from "@/lib/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The downloaded program sets NABEH_NOTES_DIR to a folder the user can write to.
// `npm start` runs from .next/standalone, which every build wipes, so prefer the project folder npm reports.
const NOTES_DIR =
  process.env.NABEH_NOTES_DIR ?? path.join(process.env.npm_config_local_prefix ?? process.cwd(), "notes");
const NOTES_PATH = path.join(NOTES_DIR, "current-meeting.md");

// The client sends the full merged markdown after each tick.
export async function POST(req: Request) {
  if (isCrossOrigin(req)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (typeof body.markdown !== "string") {
      return Response.json({ error: "markdown must be a string" }, { status: 400 });
    }
    await fs.mkdir(path.dirname(NOTES_PATH), { recursive: true });
    await fs.writeFile(NOTES_PATH, body.markdown, "utf8");
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
