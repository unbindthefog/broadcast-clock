# Broadcast Clock

Single-page HTML/CSS/JS clock: HH:MM:SS rendered in a monospace font, an
inner ring of 60 dots that fills up second by second and resets at the top
of the minute, and an outer ring of 12 always-on dots marking the hour
positions for orientation. Light/dark theme follows the OS by default.

No build step, no dependencies. Open `index.html` directly in a browser,
or serve it locally:

```bash
python3 -m http.server 8934
```

## Files

- `index.html` — structure (rings, time text), `data-format`/`data-theme`
  attributes on `<html>` for the switches below
- `style.css` — colors, sizing, and the switches. All sizing derives from
  a single `--u` unit (1% of the rendered clock size, set in JS) plus a
  handful of tunable CSS variables (`--dot-size-ring`, `--ring-hours-radius`,
  `--ring-seconds-radius`, `--letter-spacing`, `--font-size`, `--c` for hue)
- `clock.js` — ring generation and the per-second update loop
- `build.sh` — syncs the three files into `electron/web/` and builds
  `embed.html` (see Build below)

### Switches (no JS change needed)

- **Time format**: set `data-format="hhmm"` on `<html>` in `index.html` to
  hide seconds (they're still computed in the background, just not shown).
- **Theme**: follows `prefers-color-scheme` by default; set
  `data-theme="light"` or `data-theme="dark"` on `<html>` to force one.

## Build

`build.sh` does two things, neither of which builds the macOS app itself
(see below for that):

```bash
./build.sh
```

1. **sync** — mirrors `index.html`, `style.css` and `clock.js` into
   `electron/web/`, which is where the Electron app reads them from.
   The copies are byte-identical to the originals, so this is a plain
   overwrite: always edit the files in the repo root, never the copies
   under `electron/web/`.
2. **embed** — bundles the same three files into a single self-contained
   `embed.html` (inline CSS/JS, no external requests).

## Embedding elsewhere

`embed.html` is meant for `<iframe srcdoc="...">` embedding in other
projects — e.g. as a feature/easter-egg in `boatcam-dashboard` or
`backhaul-antenna-mapper-dev`. It is a generated build artifact and is
gitignored, so run `./build.sh` fresh whenever you need a copy to hand
off.

Note that the file contains plenty of double quotes of its own. Delimit
the attribute with single quotes (`srcdoc='...'`) or HTML-escape the
content first — pasting it into `srcdoc="..."` ends the attribute at the
first inner quote.

## macOS app

`electron/` wraps the same clock in a native window via Electron (a
learning exercise — not code-signed/notarized, unsigned local builds
only). It reads its own copy of the three source files from
`electron/web/`, because electron-builder only packs what lives under
`electron/` — run `./build.sh` after changing the core clock to refresh
them.

The app hides the native title bar (`titleBarStyle: "hiddenInset"`), so
`style.css` carries a `.drag-strip` you can grab to move the window. It
is `display: none` by default and switched on only when `main.js` sets
`data-shell="electron"` on `<html>`, which is what keeps the shared files
identical instead of forking them.

```bash
./build.sh       # sync electron/web/ first
cd electron
npm install
npm start        # run in dev
npm run dist     # build an unsigned .app/.dmg into electron/dist/
```
