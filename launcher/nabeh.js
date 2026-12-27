// The start script built into Nabeh.exe, Nabeh.app and nabeh (Node single executable).
// It runs the Next standalone server from the app folder next to the program.
const { spawn, spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const URL = "http://127.0.0.1:3000";
const TITLE = "<title>Nabeh</title>";
const REQ_TIMEOUT_MS = 1000;
const MAX_BODY_BYTES = 64 * 1024;
const RETRY_MS = 250;
const here = path.dirname(process.execPath);
const appDir = process.platform === "darwin" ? path.join(here, "..", "Resources", "app") : path.join(here, "app");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// One probe attempt. "nabeh" only when body contains exact <title>Nabeh</title>.
// ECONNREFUSED => "free". Timeout => "timeout". Other errors/parse/drop => "other".
function probeOnce(url = URL) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const req = http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        if (settled) return;
        body += chunk;
        if (body.length > MAX_BODY_BYTES || body.includes(TITLE)) {
          const isNabeh = body.includes(TITLE);
          res.destroy();
          finish(isNabeh ? "nabeh" : "other");
        }
      });
      res.on("end", () => {
        if (settled) return;
        finish(body.includes(TITLE) ? "nabeh" : "other");
      });
      res.on("error", () => finish("other"));
    });

    req.setTimeout(REQ_TIMEOUT_MS, () => {
      req.destroy(new Error("timeout"));
    });
    req.on("error", (err) => {
      if (err && err.code === "ECONNREFUSED") finish("free");
      else if (err && err.message === "timeout") finish("timeout");
      else finish("other");
    });
  });
}

// Probes until "nabeh"/"other" seen, or deadline passes with only ECONNREFUSED => "free".
// timeoutMeansOther: initial port check should treat timeout as "other"; while waiting for
// our own server to start, timeout means "not ready yet" so we keep trying.
async function probeNabehPort(seconds, url = URL, { timeoutMeansOther = true } = {}) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const result = await probeOnce(url);
    if (result === "nabeh" || result === "other") return result;
    if (result === "timeout") {
      if (timeoutMeansOther) return "other";
      // not ready yet: keep waiting for our own server
    } else if (Date.now() >= end) {
      return "free";
    }
    if (Date.now() >= end) return "free";
    const wait = Math.min(RETRY_MS, Math.max(0, end - Date.now()));
    if (wait === 0) return "free";
    await sleep(wait);
    if (Date.now() >= end) return "free";
  }
}

function run(cmd, args) {
  return spawnSync(cmd, args, { stdio: "ignore" }).status === 0;
}

// Speech recognition needs Chrome or Edge.
function openBrowser() {
  if (process.platform === "win32") {
    const browser = ["chrome", "msedge"].find((b) =>
      ["HKLM", "HKCU"].some((h) => run("reg", ["query", `${h}\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${b}.exe`])),
    );
    spawn("cmd", ["/c", `start "" ${browser ?? ""} ${URL}`], { stdio: "ignore", windowsHide: true, windowsVerbatimArguments: true });
  } else if (process.platform === "darwin") {
    // Detached: `open` can take a while, and the server shares this process.
    const script = 'open -a "Google Chrome" "$0" || open -a "Microsoft Edge" "$0" || open "$0"';
    spawn("sh", ["-c", script, URL], { stdio: "ignore", detached: true }).unref();
  } else {
    const browser = ["google-chrome", "chromium", "microsoft-edge", "xdg-open"].find((b) => run("sh", ["-c", `command -v ${b}`]));
    if (browser) spawn(browser, [URL], { stdio: "ignore", detached: true }).unref();
    else console.log(`Open ${URL} in Chrome or Edge.`);
  }
}

function stayOpen(message) {
  console.log(`\n${message}\nPress Enter to close.`);
  process.stdin.once("data", () => process.exit(1)).once("end", () => process.exit(1));
}

async function main() {
  // Opened from Finder there is no window, so open one in Terminal; closing it stops Nabeh.
  if (process.platform === "darwin" && process.ppid === 1) {
    spawn("open", ["-a", "Terminal", process.execPath], { stdio: "ignore", detached: true }).unref();
    return;
  }

  const initial = await probeNabehPort(1);
  if (initial === "nabeh") {
    console.log("Nabeh is already running. Opening it in your browser.");
    openBrowser();
    return;
  }
  if (initial === "other") {
    return stayOpen("Another program is already using port 3000. Close that program, then open Nabeh again.");
  }

  process.env.HOSTNAME = "127.0.0.1";
  process.env.PORT = "3000";
  // The program folder can be read-only (a Mac runs downloaded apps from a hidden copy), so save notes in Documents.
  process.env.NABEH_NOTES_DIR ??= path.join(os.homedir(), "Documents", "Nabeh");

  try {
    createRequire(__filename)(path.join(appDir, "server.js"));
  } catch (err) {
    console.error(err);
    return stayOpen("Nabeh did not start. Unzip the whole download and try again.");
  }

  const ready = await probeNabehPort(20, URL, { timeoutMeansOther: false });
  if (ready === "nabeh") {
    openBrowser();
    console.log(`\nNabeh is running. Notes are saved in ${process.env.NABEH_NOTES_DIR}`);
    console.log("Close this window to stop Nabeh.");
    return;
  }
  if (ready === "other") {
    return stayOpen("Another program is already using port 3000. Close that program, then open Nabeh again.");
  }
  return stayOpen("Nabeh did not start within 20 seconds. Close this window and try again.");
}

if (require.main === module) main();

module.exports = {
  probeNabehPort,
  probeOnce,
};