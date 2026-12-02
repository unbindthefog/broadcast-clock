# Broadcast Clock

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/clock-dark.gif">
  <img src="docs/clock-light.gif" alt="The clock in a macOS window: HH:MM:SS with an inner ring of 60 dots filling up second by second and an outer ring of 12 hour dots" width="388">
</picture>

HH:MM:SS in a monospace face, an inner ring of 60 dots that fills second
by second and resets at the top of the minute, an outer ring of 12 dots
marking the hour positions. Theme follows the OS.

No build step, no dependencies — open `index.html` in a browser.

## Switches

On `<html>` in `index.html`: `data-format="hhmm"` hides the seconds,
`data-theme="light"`/`"dark"` pins the theme. Sizes, colors and the hue
`--c` are CSS variables in `style.css` (`:root` and `.clock`); everything
scales from `--u`, set in JS to 1% of the rendered clock.

## Build

```bash
./build.sh
```

Copies `index.html`, `style.css` and `clock.js` into `electron/web/` —
the Electron app reads them from there, so always edit the originals in
the repo root — and bundles the same three files into a self-contained
`embed.html` for `<iframe srcdoc='…'>` use elsewhere — single quotes
around the attribute, the file contains plenty of double quotes of its
own. `embed.html` is a generated artifact and gitignored, so run the
script fresh whenever you need a copy.

## macOS app

`electron/` wraps the clock in a native window, with time format, theme,
LED color and always-on-top in the View and Window menus. A learning
exercise — unsigned local builds only, not code-signed or notarized.

```bash
./build.sh
cd electron
npm install
npm start        # run in dev
npm run dist     # unsigned .app/.dmg into electron/dist/
```
