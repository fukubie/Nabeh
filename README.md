# Nabeh

[![CI](https://github.com/fukubie/Nabeh/actions/workflows/ci.yml/badge.svg)](https://github.com/fukubie/Nabeh/actions/workflows/ci.yml)

A quiet helper for your meetings. Keep it open on a second screen during any call (Zoom, Meet, Teams, Slack…). It listens, whispers short tips on what to say next, and takes notes for you.

## Get started

1. **Install Node.js.** Go to [nodejs.org](https://nodejs.org) and click the **LTS** button. Nabeh needs version 22 or newer.
2. **Download Nabeh.** Get `nabeh-v1.0.0.zip` from [Releases](https://github.com/fukubie/Nabeh/releases) and unzip it.
3. **Double-click Start Nabeh** in the unzipped folder: `Start Nabeh.bat` on Windows, `Start Nabeh.command` on a Mac. The first time on a Mac, right-click it and choose **Open**. On Linux, open `start-nabeh.sh`.

Nabeh opens in your browser. It asks what the meeting is, then you share the meeting tab (or use the microphone only), and it starts listening. If it asks for an AI key, paste one from OpenAI, Anthropic or OpenRouter. Or install [Ollama](https://ollama.com) for a free model on your own computer.

A small window also opens. Keep it open while you use Nabeh. Close it to stop Nabeh. If Node.js is missing, that window tells you and opens the download page.

## What works where

- **Chrome or Edge on a computer:** everything.
- **Safari and Firefox:** not supported. Open Nabeh in Chrome or Edge.
- **Phones and tablets:** the microphone only, no tab sharing. It needs a developer setup for now: see [Using a phone or tablet](#using-a-phone-or-tablet).

## Use

- **Settings:** the gear icon (top-right) or **Ctrl/⌘ + .**. Pick your model, paste a key, and add notes you don't want to forget before the meeting.
- **Tips** fade in on the screen and fade out after ~20 seconds.
- **Dot (bottom-left):** green = listening, gray = paused, amber = problem (hover to see why). Click it to pause.
- **Notes** save automatically to `notes/current-meeting.md` in the Nabeh folder. Download them or start a new meeting from Settings.
- **No meeting?** Turn on **Simulate transcript** in Settings to try it out.

## Using headphones

In microphone mode, Nabeh only hears what your microphone hears. With headphones, that is usually just you, so it misses the other side of the call.

- **Use speakers.** This is the simplest option: the microphone picks up both sides.
- **Use Screenpipe as the audio source.** It also records your system audio, so Nabeh hears the other side too. Screenpipe even labels speakers as `[You]` and `[Other]`. See [Screenpipe](https://github.com/mediar-ai/screenpipe).
- **Screenpipe is a separate app** you install yourself from [github.com/screenpipe/screenpipe](https://github.com/screenpipe/screenpipe); Nabeh doesn't install it. If its API security is on, paste its API token in Settings.

## Troubleshooting

- **Amber dot / microphone blocked:** Click the lock icon in the browser address bar, allow microphone access, and reload the page.
- **Couldn't reach model:** Make sure Ollama is running and the `llama3.1` model is downloaded (see [For developers](#for-developers)), or paste an API key in Settings.
- **Missing API key:** Paste your key in Settings.
- **Nabeh did not start:** Unzip the whole folder first, then double-click **Start Nabeh** again.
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

Open **http://localhost:3000** in Chrome or Edge. See [CONTRIBUTING.md](CONTRIBUTING.md) for checks and where things live.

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
