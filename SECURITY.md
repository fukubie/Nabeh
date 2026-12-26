# Security Policy

## Supported versions

Only the latest code on `main` and the latest release (1.0.0 or newer) get security fixes.

## Reporting a vulnerability

**Please don't open a public issue.** Report it privately instead:

1. Go to the [Security tab](https://github.com/fukubie/Nabeh/security) → **Report a vulnerability**.
2. Describe the problem, how to reproduce it, and what an attacker could do with it.

You'll get a reply within 7 days. Once a fix ships, you'll be credited in the advisory unless you'd rather stay anonymous.

## How Nabeh handles your data

Nabeh is meant to run **on your own computer** (`localhost`). Don't deploy it to a public server: the API route uses your server-side API keys and writes files to disk.

- **API keys** typed into Settings are stored in your browser's `localStorage` and sent only to your own local Nabeh server, which forwards them to the provider you picked.
- **Transcripts** go to the AI provider you choose. With Ollama they never leave your machine.
- **Microphone mode** uses the browser's built-in speech recognition. In Chrome, this sends audio to Google's speech service.
- **Notes** are saved locally. The downloaded program saves them in the `Nabeh` folder inside Documents (`Documents/Nabeh`). When you run from source, they are saved in `notes/`, which git ignores.
