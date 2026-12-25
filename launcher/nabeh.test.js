import { createServer } from "node:http";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";

const { waitForNabeh, PORT_TAKEN } = createRequire(import.meta.url)("./nabeh.js");

let server;
afterEach(
  () =>
    new Promise((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
      server = undefined;
    }),
);

function serve(handler) {
  return new Promise((resolve) => {
    server = createServer(handler).listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

// A port nothing listens on: bind one, read it, then let it go.
async function freePort() {
  const url = await serve((_req, res) => res.end());
  const port = new URL(url).port;
  await new Promise((resolve) => server.close(resolve));
  server = undefined;
  return `http://127.0.0.1:${port}`;
}

describe("waitForNabeh", () => {
  it("says Nabeh is running when Nabeh answers", async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><html><head><title>Nabeh</title></head><body></body></html>");
    });

    expect(await waitForNabeh(1, url)).toBe("nabeh");
  });

  it("does not take another program's error page for Nabeh", async () => {
    // The report's test server: anything on port 3000 used to count as Nabeh.
    const url = await serve((_req, res) => {
      res.writeHead(404, { "content-type": "text/html" });
      res.end("<h1>Not found</h1>");
    });

    expect(await waitForNabeh(1, url)).toBe("other");
  });

  it("does not take another program's app page for Nabeh", async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><html><head><title>Some other tool</title></head><body>hello</body></html>");
    });

    expect(await waitForNabeh(1, url)).toBe("other");
  });

  it("reports nothing listening on a free port", async () => {
    expect(await waitForNabeh(1, await freePort())).toBe("none");
  });

  it("tells the user to close the other program", () => {
    expect(PORT_TAKEN).toContain("Port 3000 is used by another program");
  });
});
