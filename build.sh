#!/usr/bin/env bash
# Two build steps for the clock. Neither one builds the macOS app itself —
# that's `npm run dist` inside electron/. This script only makes sure the
# app (and the embed) are looking at the current sources.
#
#   1. sync  — mirror index.html/style.css/clock.js into electron/web/.
#              The Electron app needs its own copy because electron-builder
#              only packs what lives under electron/. The three files are
#              kept byte-identical: the app's drag strip is in the shared
#              style.css, switched on by the data-shell attribute that
#              electron/main.js sets, so there is nothing to merge here.
#              This overwrites electron/web/ unconditionally — edit the
#              files in the repo root, never the copies.
#
#   2. embed — bundle the three files into a single self-contained
#              embed.html (inline <style>/<script>, no external requests)
#              for <iframe srcdoc="..."> embedding in other projects.
#              embed.html is a generated artifact (see .gitignore) — run
#              this script fresh whenever you need a copy to hand off.
set -euo pipefail
cd "$(dirname "$0")"

SOURCES=(index.html style.css clock.js)

mkdir -p electron/web
for f in "${SOURCES[@]}"; do
  cp "$f" "electron/web/$f"
done
echo "Synced ${SOURCES[*]} -> electron/web/"

python3 - <<'PY'
import sys


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def inline(html, tag, replacement):
    # str.replace is a silent no-op when the tag isn't found, which would
    # write an embed.html that still points at style.css/clock.js. Inside an
    # <iframe srcdoc> there is no base URL to resolve those against, so the
    # clock would come up dead with the build still reporting success.
    if tag not in html:
        sys.exit(f"build.sh: tag not found in index.html, was it reformatted? {tag}")
    return html.replace(tag, replacement, 1)


html = read("index.html")
html = inline(
    html,
    '<link rel="stylesheet" href="style.css">',
    f"<style>\n{read('style.css')}\n</style>",
)
html = inline(
    html,
    '<script src="clock.js"></script>',
    f"<script>\n{read('clock.js')}\n</script>",
)

with open("embed.html", "w", encoding="utf-8") as f:
    f.write(html)

print("Wrote embed.html")
PY
