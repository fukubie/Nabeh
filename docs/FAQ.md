# Frequently asked questions

## What is Nabeh?

Nabeh is a calm second monitor meeting companion. It is designed to take silent notes and surface helpful prompts during a meeting without taking attention away from the conversation.

## What do I need to run it locally?

You need Node.js at the version named in `.nvmrc`, plus the dependencies from `package.json`. Copy `.env.local.example` to `.env.local` and fill in the values for your own environment before starting the app.

## Where should I put local settings?

Keep local values in `.env.local`. Do not commit that file, and do not share API keys or meeting content in issues or screenshots.

## What if the app starts but meeting features do not work?

Check that your local environment values are present, that the browser has permission to use the microphone if you enabled audio features, and that no other app is holding the same device. Reload the page after changing environment values, because the development server reads them at startup.

## What if notes or prompts look incomplete?

Confirm the meeting audio is reaching the app, speak for a short test, and check the browser console for errors. If you report the problem, include your browser, operating system, Node.js version and the exact console message, with private meeting content removed.

## How do I run the tests?

Use the test command defined in `package.json`. If a test fails on a clean checkout, include the command you ran and the first failing test name in your report.

## Where do I report a problem?

Search existing issues first. If there is no match, open a new issue with steps to reproduce, expected behaviour, actual behaviour and your environment details.
