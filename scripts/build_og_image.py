#!/usr/bin/env python3
"""Render the Open Graph preview card (assets/og-image.png).

Lays the card out as HTML, in the fonts and colours of the site, and screenshots
it with headless Chromium. The fonts come from Google Fonts, as they do on the
site; if one is missing the script stops instead of using a substitute.

Facebook stores a preview picture under its address and does not fetch it again,
so with every new picture raise the ?v= number of og:image in index.html too.

Requires Playwright's Chromium. Usage: python3 scripts/build_og_image.py
"""
import os
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/og-image.png"

CARD = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,500;1,6..72,400&family=Inter:wght@400;600&family=IBM+Plex+Mono:wght@400&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: #fcfcfa; color: #15181f;
         font-family: 'Inter', sans-serif; overflow: hidden; }
  .card { height: 100%; padding: 70px 72px 66px; display: flex; flex-direction: column;
          white-space: nowrap; }
  .eyebrow { font-family: 'IBM Plex Mono', monospace; font-size: 24px; letter-spacing: .12em;
             text-transform: uppercase; color: #606775; }
  /* Sized so that the name is as wide as the rule below it. */
  h1 { font-family: 'Newsreader', serif; font-weight: 500; font-size: 118.5px; line-height: 1.02;
       letter-spacing: -.027em; margin: 34px 0 0 -2px; }
  .role { font-family: 'Newsreader', serif; font-size: 41px; font-style: italic;
          color: #4a505c; margin-top: 20px; }
  .foot { margin-top: auto; position: relative; display: flex; justify-content: space-between;
          align-items: flex-end; border-top: 1px solid #cfcec7; padding-top: 34px; }
  .foot::before { content: ''; position: absolute; left: 0; top: -3px; width: 96px; height: 5px;
                  background: #012169; }
  .topics { font-size: 31px; line-height: 1.42; color: #4a505c; }
  .topics b { font-weight: 600; color: #15181f; }
  .link { font-size: 25px; line-height: 1.76; font-weight: 600; color: #012169; }
</style>
<div class="card">
  <p class="eyebrow">Duke University &middot; Electrical &amp; Computer Engineering</p>
  <h1>Md Hassanuzzaman</h1>
  <p class="role">PhD Candidate &middot; Machine learning for physiological signals</p>
  <div class="foot">
    <p class="topics"><b>Multimodal foundation models</b><br>Congenital heart disease screening</p>
    <p class="link">hassan1503.github.io/Hassan1503</p>
  </div>
</div>
"""

SHOT = """
const { chromium } = require('playwright');
const FACES = ['500 118.5px Newsreader', 'italic 400 41px Newsreader', '400 31px Inter',
               '600 31px Inter', '400 24px "IBM Plex Mono"'];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto('file://' + process.argv[2]);
  const missing = await p.evaluate(async faces => {
    const got = await Promise.all(faces.map(f => document.fonts.load(f).catch(() => [])));
    await document.fonts.ready;
    return faces.filter((f, i) => !got[i].length);
  }, FACES);
  if (missing.length) {
    console.error('fonts not loaded: ' + missing.join(', '));
    process.exit(1);
  }
  await p.screenshot({ path: process.argv[3] });
  await b.close();
})();
"""


def main() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        (tmp / "card.html").write_text(CARD, encoding="utf-8")
        (tmp / "shot.js").write_text(SHOT, encoding="utf-8")
        env = dict(os.environ)
        # Playwright installed globally rather than beside this script.
        env.setdefault("NODE_PATH", "/opt/node22/lib/node_modules")
        r = subprocess.run(["node", str(tmp / "shot.js"), str(tmp / "card.html"), str(OUT)],
                           env=env, capture_output=True, text=True)
        if r.returncode:
            sys.exit("chromium render failed:\n%s" % (r.stderr or r.stdout))
    print("wrote %s (%.0f KB)" % (OUT, OUT.stat().st_size / 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main())
