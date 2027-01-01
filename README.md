# Nabeh

[![CI](https://github.com/fukubie/Nabeh/actions/workflows/ci.yml/badge.svg)](https://github.com/fukubie/Nabeh/actions/workflows/ci.yml)

A quiet helper for your meetings. Keep it open on a second screen during any call (Zoom, Meet, Teams, Slack…). It listens, whispers short tips on what to say next, and takes notes for you.

## Get started

Nothing to install. Download the file for your computer from [Releases](https://github.com/fukubie/Nabeh/releases):

- **Windows:** `nabeh-v1.0.0-windows-x64.zip`. Unzip it and double-click **Nabeh.exe**. If "Windows protected your PC" appears, click **More info**, then **Run anyway**.
- **Mac:** `nabeh-v1.0.0-macos-arm64.zip` for Apple chips (M1 or newer), `nabeh-v1.0.0-macos-x64.zip` for Intel. Unzip it and open **Nabeh.app**. The first time, macOS blocks it: go to **System Settings → Privacy & Security** and click **Open Anyway**.
- **Linux:** `nabeh-v1.0.0-linux-x64.tar.gz`. Unpack it, open a terminal in the `nabeh` folder and run `./nabeh`.

Nabeh opens in your browser. It asks what the meeting is, then you share the meeting tab (or use the microphone only), and it starts listening. If it asks for an AI key, paste one from OpenAI, Anthropic or OpenRouter. Or install [Ollama](https://ollama.com) for a free model on your own computer.

A small window also opens. Keep it open while you use Nabeh. Close it to stop Nabeh.

## What works where

- **Chrome or Edge on a computer:** everything.
- **Safari and Firefox:** not supported. Open Nabeh in Chrome or Edge.
- **Phones and tablets:** the microphone only, no tab sharing. It needs a developer setup for now: see [Using a phone or tablet](#using-a-phone-or-tablet).

## Use

- **Settings:** the gear icon (top-right) or **Ctrl/⌘ + .**. Pick your model, paste a key, and add notes you don't want to forget before the meeting.
- **Tips** fade in on the screen and fade out after ~45 seconds, or sooner if a newer tip arrives.
- **Dot (bottom-left):** green = listening, gray = paused, amber = problem (hover to see why). Click it to pause.
- **Notes** save automatically to `current-meeting.md` in the `Nabeh` folder inside your Documents folder. Download them or start a new meeting from Settings.
- **No meeting?** Turn on **Simulate transcript** in Settings to try it out.

## Using headphones

In microphone mode, Nabeh only hears what your microphone hears. With headphones, that is usually just you, so it misses the other side of the call.

- **Share the meeting tab.** Open the call in a browser tab, in Chrome or Edge on a computer. For a Zoom or Teams call, join it in your browser instead of the app. In Nabeh, click **Share meeting tab and start**, pick that tab, and keep tab audio ticked. Nabeh then hears the other people through the tab, so headphones are fine.
- **Use speakers.** This is the simplest option: the microphone picks up both sides.
- **Use Screenpipe as the audio source.** It also records your system audio, so Nabeh hears the other side too. Screenpipe even labels speakers as `[You]` and `[Other]`.
- **Screenpipe is a separate app** you install yourself from [github.com/screenpipe/screenpipe](https://github.com/screenpipe/screenpipe); Nabeh doesn't install it. If its API security is on, paste its API token in Settings.

## Troubleshooting

- **Amber dot / microphone blocked:** Click the lock icon in the browser address bar, allow microphone access, and reload the page.
- **Couldn't reach model:** Make sure Ollama is running and the `llama3.1` model is downloaded (see [For developers](#for-developers)), or paste an API key in Settings.
- **Missing API key:** Paste your key in Settings.
- **Another page opens instead of Nabeh:** Another program is probably using port 3000. Close that program, then open Nabeh again.
- **Nabeh did not start:** Unzip the whole download first, then open Nabeh from the unzipped folder. If another program uses port 3000, close it and try again. If you see "Nabeh did not start within 20 seconds", close the window and open Nabeh again.
- **Nothing heard with headphones:** See [Using headphones](#using-headphones) for audio source options.
- **Firefox or Safari:** Microphone mode requires Chrome or Edge.

# Screenshot
<img width="1912" height="1082" alt="Screenshot 2026-11-26 145425" src="https://github.com/user-attachments/assets/3912bc6d-c681-4841-9fbf-e0a9a412626a" />


## Privacy

Nabeh runs on your computer. Transcripts go only to the AI provider you pick (with Ollama, nothing leaves your machine). In Chrome, microphone mode uses Google's speech service. Details are in [SECURITY.md](SECURITY.md). Accessibility commitment and known limits: [ACCESSIBILITY.md](ACCESSIBILITY.md).

## For developers

You need **Node.js 22+**. Run it from source:

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in Chrome or Edge. From source, notes save to `notes/current-meeting.md` in the project. See [CONTRIBUTING.md](CONTRIBUTING.md) for checks and where things live.

- **Ollama model:** for the default model, run `ollama pull llama3.1`.
- **API keys in a file:** add them to `.env.local` using the variable names in `.env.local.example`.

### Using a phone or tablet

1. Connect your phone or tablet to the same Wi-Fi as your computer.
2. Find your computer's IP address: `ipconfig` (Windows), `ipconfig getifaddr en0` (macOS) or `hostname -I` (Linux).
3. Run `npm run dev -- -H <your-ip> --experimental-https`. The microphone needs HTTPS, so the first run installs a local certificate on your computer and may ask for permission.
4. On the phone, open `https://<your-ip>:3000` in Chrome, accept the certificate warning, and allow the microphone.

Use the real IP address, not `0.0.0.0`, or the page loads but doesn't respond. Settings are saved per browser, so choose your model and add your key on the phone too.

## Contributing

New contributors are welcome. Start with a [good first issue](https://github.com/fukubie/Nabeh/labels/good%20first%20issue) and read [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE): free to use, change and share.
