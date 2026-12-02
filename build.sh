#!/usr/bin/env bash
# Two build steps for the clock. Neither one builds the macOS app itself —
# that's `npm run dist` inside electron/. This script only makes sure the
# app (and the embed) are looking at the current sources.
#
#   ./build.sh        both steps
#   ./build.sh sync   step 1 only
#
# `npm start` and `npm run dist` run the sync first (prestart/predist in
# electron/package.json), so the app can't be launched or packed from stale
# copies. Only the sync: the embed is nothing the app needs, and it depends
# on python3 and on the two tags in index.html, neither of which should be
# able to stop the app from starting. Nothing stops a commit from carrying
# a stale electron/web/ either, so run the script after editing one of the
# three files.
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
#              for <iframe srcdoc='...'> embedding in other projects.
#              Single quotes around the attribute: the file is full of
#              double quotes of its own, so srcdoc="..." ends at the first
#              one.
#              embed.html is a generated artifact (see .gitignore) — run
#              this script fresh whenever you need a copy to hand off.
set -euo pipefail
cd "$(dirname "$0")"

MODE="${1:-all}"
if [ "$MODE" != "all" ] && [ "$MODE" != "sync" ]; then
  echo "usage: ${0##*/} [sync]" >&2
  exit 2
fi

SOURCES=(index.html style.css clock.js)

mkdir -p electron/web
for f in "${SOURCES[@]}"; do
  cp "$f" "electron/web/$f"
done
echo "Synced ${SOURCES[*]} -> electron/web/"

if [ "$MODE" = "sync" ]; then
  exit 0
fi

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
