# Troubleshooting

This guide expands on the troubleshooting notes in the README for Nabeh, a calm second monitor meeting assistant and silent note taker.

## Nabeh does not start

Confirm that you are using the Node.js version in `.nvmrc` and that dependencies are installed. Check `package.json` for the available scripts and run the command from the repository root. If a port is already in use, stop the other process or choose a free port through the normal configuration.

## Local configuration is not picked up

Compare your local environment file with `.env.local.example`. Confirm that variable names match exactly and restart the development server after changing them. Never commit a real environment file or share keys in an issue.

## Audio is not captured

Check microphone and system audio permissions for your browser or operating system. Confirm that the correct input device is selected and that another application is not holding it exclusively. Test with a short recording outside a meeting before changing model or transcription settings.

## Transcription is missing or inaccurate

Confirm that speech is reaching the selected input at a clear level. Background noise, overlapping speakers, and a distant microphone reduce accuracy. Check language settings, then test with a short clear sentence. If a local model is used, confirm that the model files finished downloading and that the machine has enough memory.

## Notes are not saved

Check that the notes location is writable and that the disk is not full. Confirm whether you are looking in the expected `notes` directory for the current run. Avoid editing the same note file in another application while Nabeh is writing to it.

## The second monitor view is blank or stale

Refresh the view and confirm that the main Nabeh process is still running. Check that both windows point at the same local server and that a firewall or browser extension is not blocking local requests. If the view updates after a refresh but then stalls, note the browser and operating system in your report.

## Tests fail locally

Install dependencies from a clean state, confirm your Node.js version, and run the failing test on its own. Check whether the test needs local configuration, audio devices, or network access. If the failure also happens on an unchanged checkout, report the command and full output.

## Reporting a problem

Search existing issues before opening a new one. Include your operating system, browser, Node.js version, the exact command, relevant configuration with secrets removed, the error output, and the result you expected. Do not include meeting recordings, transcripts, or private notes in a public issue.
