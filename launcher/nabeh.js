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

// Succeeds as soon as something answers, fails after `seconds`.
function answers(seconds) {
  const end = Date.now() + seconds * 1000;
  return new Promise((resolve) => {
    (function ask() {
      http
        .get(URL, (res) => {
          res.resume();
          resolve(true);
        })
        .on("error", () => (Date.now() < end ? setTimeout(ask, 250) : resolve(false)));
    })();
  });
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

  if (await answers(1)) {
    console.log("Nabeh is already running. Opening it in your browser.");
    openBrowser();
    return;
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

  if (!(await answers(20))) return stayOpen("Nabeh did not start within 20 seconds. Close this window and try again.");
  openBrowser();
  console.log(`\nNabeh is running. Notes are saved in ${process.env.NABEH_NOTES_DIR}`);
  console.log("Close this window to stop Nabeh.");
}

main();
