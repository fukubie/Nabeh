import { createServer as createHttpServer } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";

const { waitForNabeh, PORT_TAKEN } = createRequire(import.meta.url)("./nabeh.js");

let server;
let sockets = [];
afterEach(
  () =>
    new Promise((resolve) => {
      for (const socket of sockets) socket.destroy();
      sockets = [];
      if (!server) return resolve();
      server.closeAllConnections?.();
      server.close(() => resolve());
      server = undefined;
    }),
);

function serve(handler) {
  return new Promise((resolve) => {
    server = createHttpServer(handler).listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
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

  it("treats a program that accepts the connection and never replies as the port being taken", async () => {
    // Nothing answers: the old check waited forever, the new one times out and says the port is taken.
    const url = await serve(() => {});

    const started = Date.now();
    expect(await waitForNabeh(1, url)).toBe("other");
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("treats a program that does not speak HTTP as the port being taken", async () => {
    const url = await new Promise((resolve) => {
      server = createTcpServer((socket) => {
        sockets.push(socket);
        socket.end("this is not http\r\n\r\n");
      });
      server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
    });

    expect(await waitForNabeh(1, url)).toBe("other");
  });
});
