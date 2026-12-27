import { afterEach, describe, expect, test } from "vitest";
import http from "node:http";
import net from "node:net";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { probeNabehPort, probeOnce } = require("./nabeh.js");

function listen(server) {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function close(server) {
  return new Promise((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
  });
}

function urlFor(server) {
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

describe("launcher port probe", () => {
  test("classifies real Nabeh by exact title", async () => {
    const server = await listen(
      http.createServer((req, res) => {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<!doctype html><html><head><title>Nabeh</title></head><body>ok</body></html>");
      }),
    );
    try {
      await expect(probeOnce(urlFor(server))).resolves.toBe("nabeh");
      await expect(probeNabehPort(1, urlFor(server))).resolves.toBe("nabeh");
    } finally {
      await close(server);
    }
  });

  test("classifies other HTTP app as other", async () => {
    const server = await listen(
      http.createServer((req, res) => {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<!doctype html><html><head><title>Something Else</title></head></html>");
      }),
    );
    try {
      await expect(probeOnce(urlFor(server))).resolves.toBe("other");
      await expect(probeNabehPort(1, urlFor(server))).resolves.toBe("other");
    } finally {
      await close(server);
    }
  });

  test("treats timeout as other on initial check", async () => {
    const sockets = new Set();
    const server = http.createServer(() => {
      // never respond
    });
    server.on("connection", (s) => {
      sockets.add(s);
      s.on("close", () => sockets.delete(s));
    });
    await listen(server);
    try {
      const start = Date.now();
      await expect(probeOnce(urlFor(server))).resolves.toBe("timeout");
      await expect(probeNabehPort(0, urlFor(server))).resolves.toBe("other");
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(900);
      expect(elapsed).toBeLessThan(3000);
    } finally {
      for (const s of sockets) s.destroy();
      await close(server);
    }
  });

  test("keeps waiting when own server is slow to answer, then detects Nabeh", async () => {
    const sockets = new Set();
    let slow = true;
    const server = http.createServer((req, res) => {
      if (slow) return; // never respond yet
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><html><head><title>Nabeh</title></head><body>ok</body></html>");
    });
    server.on("connection", (s) => {
      sockets.add(s);
      s.on("close", () => sockets.delete(s));
    });
    await listen(server);
    try {
      setTimeout(() => {
        slow = false;
      }, 1200);
      const start = Date.now();
      await expect(
        probeNabehPort(5, urlFor(server), { timeoutMeansOther: false }),
      ).resolves.toBe("nabeh");
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(1000);
      expect(elapsed).toBeLessThan(5000);
    } finally {
      for (const s of sockets) s.destroy();
      await close(server);
    }
  });

  test("classifies free port after deadline as free", async () => {
    const blocker = net.createServer();
    await listen(blocker);
    const { port } = blocker.address();
    await close(blocker); // port now free / nothing listening

    const url = `http://127.0.0.1:${port}`;
    const start = Date.now();
    await expect(probeNabehPort(0.3, url)).resolves.toBe("free");
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(200);
  });

  test("treats dropped connection as other", async () => {
    const server = net.createServer((socket) => {
      socket.destroy();
    });
    await listen(server);
    try {
      await expect(probeOnce(urlFor(server))).resolves.toBe("other");
    } finally {
      await close(server);
    }
  });
});
