# Accessibility

Nabeh should be usable by everyone, including people who use a keyboard only, a screen reader, or reduced-motion settings. We aim for [WCAG 2.2 level AA](https://www.w3.org/TR/WCAG22/) before the 1.0.0 release.

## Supported environments

- **Browsers:** Chrome and Edge (latest two versions). Microphone mode relies on their built-in speech recognition. Other browsers work only with the Screenpipe audio source.
- **Operating systems:** Windows, macOS and Linux.
- **Assistive tech we test with:** keyboard only, NVDA (Windows) and VoiceOver (macOS).

## Known limitations

We're working on these. Each one links to its issue:

- The Settings drawer isn't announced as a dialog and doesn't move keyboard focus ([#22](https://github.com/fukubie/Nabeh/issues/22)).
- Screen readers don't read new whispers aloud yet ([#23](https://github.com/fukubie/Nabeh/issues/23)).
- Animations ignore the system "reduce motion" setting ([#24](https://github.com/fukubie/Nabeh/issues/24)).
- The theme toggle, gear icon and hint text are faint on purpose, so their contrast is low until you hover over them.
- Whispers fade out after about 20 seconds. You can always reread them in the Live notes inside Settings.
- Speech recognition accuracy depends on the browser and may be lower for some accents and speech patterns.

## Report a barrier

If something in Nabeh is hard or impossible for you to use, we want to know.

- **Publicly:** [open an issue](https://github.com/fukubie/Nabeh/issues/new?labels=accessibility) with the `accessibility` label.
- **Privately:** use [this contact form](https://forms.gle/io9biCMLbfhqaupk6).

Please tell us what you were trying to do, what got in the way, and which browser and assistive technology you use. We aim to reply within 7 days.
