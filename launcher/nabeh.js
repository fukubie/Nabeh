// The start script built into Nabeh.exe, Nabeh.app and nabeh (Node single executable).
// It runs the Next standalone server from the app folder next to the program.
const { spawn, spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const URL = "http://127.0.0.1:3000";
const here = path.dirname(process.execPath);
const appDir = process.platform === "darwin" ? path.join(here, "..", "Resources", "app") : path.join(here, "app");

// The page Nabeh serves, and the only thing that tells it apart from another program on the port.
const NABEH_TITLE = "<title>Nabeh</title>";
const PORT_TAKEN = "Port 3000 is used by another program, so Nabeh can't start. Close that program, then open Nabeh again.";

// One request to the port, reading only the start of the page. "nabeh" when Nabeh answers,
// "other" when another program does, "none" when nothing is listening, "slow" when the
// connection was accepted but nothing arrived in time.
function probe(url = URL) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (state) => {
      if (settled) return;
      settled = true;
      resolve(state);
    };
    const req = http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        body += chunk;
        if (body.includes(NABEH_TITLE)) {
          done("nabeh");
          req.destroy();
        } else if (body.length > 8192) {
          done("other");
          req.destroy();
        }
      });
      res.on("end", () => done(body.includes(NABEH_TITLE) ? "nabeh" : "other"));
      res.on("error", () => done("other"));
    });
    // Refused means nothing is listening. Anything else - a dropped connection, a program that
    // does not speak HTTP - means the port is taken, so starting Nabeh would only hit EADDRINUSE.
    req.on("error", (err) => done(err.code === "ECONNREFUSED" ? "none" : "other"));
    // Silence is not an answer: the caller decides whether that means another program or a
    // server of ours that is still starting.
    req.setTimeout(2000, () => {
      req.destroy();
      done("slow");
    });
  });
}

// Polls until the port answers or `seconds` pass. Another program answering ends the wait at
// once: waiting cannot turn it into Nabeh. `slowIsOther` says what a program that accepts the
// connection and stays silent means: before we start, another program holding the port; right
// after we start Nabeh, Nabeh booting, which accepts connections before it can reply, so we
// keep waiting for it instead of telling the user to close something.
async function waitForNabeh(seconds, url = URL, { slowIsOther = true } = {}) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const state = await probe(url);
    if (state === "nabeh" || state === "other") return state;
    if (state === "slow" && slowIsOther) return "other";
    if (Date.now() >= end) return "none";
    await new Promise((resolve) => setTimeout(resolve, 250));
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

  const port = await waitForNabeh(1);
  if (port === "nabeh") {
    console.log("Nabeh is already running. Opening it in your browser.");
    openBrowser();
    return;
  }
  if (port === "other") return stayOpen(PORT_TAKEN);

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

  const started = await waitForNabeh(20, URL, { slowIsOther: false });
  // Another program may have taken the port between the check above and the start, in which case
  // the server exits with EADDRINUSE; say so rather than blaming the 20-second wait.
  if (started === "other") return stayOpen(PORT_TAKEN);
  if (started !== "nabeh") {
    return stayOpen("Nabeh did not start within 20 seconds. Close this window and try again.");
  }
  openBrowser();
  console.log(`\nNabeh is running. Notes are saved in ${process.env.NABEH_NOTES_DIR}`);
  console.log("Close this window to stop Nabeh.");
}

// The single executable runs this file as the main module; tests require it instead.
if (require.main === module) main();
else module.exports = { waitForNabeh, probe, PORT_TAKEN, NABEH_TITLE };
