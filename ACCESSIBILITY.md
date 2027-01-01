# Accessibility

Nabeh should be usable by everyone, including people who use a keyboard only, a screen reader, or reduced-motion settings. We aim for [WCAG 2.2 level AA](https://www.w3.org/TR/WCAG22/).

## Supported environments

- **Browsers:** Chrome and Edge (latest two versions). Microphone mode relies on their built-in speech recognition. Other browsers work only with the Screenpipe audio source.
- **Operating systems:** Windows, macOS and Linux.
- **Assistive tech we test with:** keyboard only, NVDA (Windows) and VoiceOver (macOS).

## Known limitations

These still get in the way for some people:

- The theme toggle and gear icon are faint on purpose, so their contrast is low until you hover over them. Hint text is always faint.
- Whispers fade out after about 45 seconds, or sooner if a newer one arrives, and can't be reread. The Live notes inside Settings keep key points, decisions and action items, not the whispers themselves.
- Speech recognition accuracy depends on the browser and may be lower for some accents and speech patterns.

## Report a barrier

If something in Nabeh is hard or impossible for you to use, we want to know.

- **Publicly:** [open an issue](https://github.com/fukubie/Nabeh/issues/new?labels=accessibility) with the `accessibility` label.
- **Privately:** use [this contact form](https://forms.gle/io9biCMLbfhqaupk6).

Please tell us what you were trying to do, what got in the way, and which browser and assistive technology you use. We aim to reply within 7 days.
