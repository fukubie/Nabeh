const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const net = require("node:net");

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

test("classifies real Nabeh by exact title", async (t) => {
  const server = await listen(
    http.createServer((req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><html><head><title>Nabeh</title></head><body>ok</body></html>");
    }),
  );
  t.after(() => close(server));

  assert.equal(await probeOnce(urlFor(server)), "nabeh");
  assert.equal(await probeNabehPort(1, urlFor(server)), "nabeh");
});

test("classifies other HTTP app as other", async (t) => {
  const server = await listen(
    http.createServer((req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><html><head><title>Something Else</title></head></html>");
    }),
  );
  t.after(() => close(server));

  assert.equal(await probeOnce(urlFor(server)), "other");
  assert.equal(await probeNabehPort(1, urlFor(server)), "other");
});

test("classifies hanging server as other (timeout)", async (t) => {
  const sockets = new Set();
  const server = http.createServer(() => {
    // never respond
  });
  server.on("connection", (s) => {
    sockets.add(s);
    s.on("close", () => sockets.delete(s));
  });
  await listen(server);
  t.after(async () => {
    for (const s of sockets) s.destroy();
    await close(server);
  });

  const start = Date.now();
  assert.equal(await probeOnce(urlFor(server)), "other");
  const elapsed = Date.now() - start;
  assert.ok(elapsed >= 900, `expected ~1s timeout, got ${elapsed}ms`);
  assert.ok(elapsed < 3000, `timeout took too long: ${elapsed}ms`);
});

test("classifies free port after deadline as free", async () => {
  const blocker = net.createServer();
  await listen(blocker);
  const { port } = blocker.address();
  await close(blocker); // port now free / nothing listening

  const url = `http://127.0.0.1:${port}`;
  const start = Date.now();
  assert.equal(await probeNabehPort(0.3, url), "free");
  const elapsed = Date.now() - start;
  assert.ok(elapsed >= 200, `should retry until deadline, got ${elapsed}ms`);
});

test("treats dropped connection as other", async (t) => {
  const server = net.createServer((socket) => {
    socket.destroy();
  });
  await listen(server);
  t.after(() => close(server));

  assert.equal(await probeOnce(urlFor(server)), "other");
});