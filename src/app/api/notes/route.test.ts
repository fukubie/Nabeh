import { promises as fs } from "fs";
import path from "path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

vi.mock("fs", () => ({
  promises: { mkdir: vi.fn(), writeFile: vi.fn() },
}));

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost:3000/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/notes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects cross-origin requests and writes nothing", async () => {
    const res = await post({ markdown: "# Hi" }, { origin: "https://evil.example", host: "localhost:3000" });
    expect(res.status).toBe(403);
    expect(fs.writeFile).not.toHaveBeenCalled();
  });

  it("rejects non-string markdown and writes nothing", async () => {
    const res = await post({ markdown: 42 });
    expect(res.status).toBe(400);
    expect(fs.writeFile).not.toHaveBeenCalled();
  });

  it("writes the markdown to notes/current-meeting.md", async () => {
    const res = await post({ markdown: "# Hi" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fs.writeFile).toHaveBeenCalledOnce();
    const [file, content] = vi.mocked(fs.writeFile).mock.calls[0];
    expect(String(file).replace(/\\/g, "/")).toMatch(/notes\/current-meeting\.md$/);
    expect(content).toBe("# Hi");
  });

  it("writes to NABEH_NOTES_DIR when the program sets it", async () => {
    vi.resetModules();
    vi.stubEnv("NABEH_NOTES_DIR", path.join("home", "Documents", "Nabeh"));
    const route = await import("./route");
    const mocked = await import("fs");
    await route.POST(new Request("http://localhost:3000/api/notes", { method: "POST", body: JSON.stringify({ markdown: "# Hi" }) }));
    vi.unstubAllEnvs();
    expect(vi.mocked(mocked.promises.writeFile).mock.calls[0][0]).toBe(path.join("home", "Documents", "Nabeh", "current-meeting.md"));
  });
});
