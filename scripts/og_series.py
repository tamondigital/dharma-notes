"""One 1200×630 link-preview image per series, from content/site.json, into public/og/<channel>/<series>.png.

Fills the scripts/og-image.html card (kicker, title, line, no lotus when the title needs the width) and
screenshots it with headless Chrome. Run after a snapshot that adds or renames a series:
  python3 scripts/og_series.py            # every series without an image
  python3 scripts/og_series.py --all      # every series
A series without an image keeps the site's og.png (src/lib/seo.ts seriesImage).
"""
import argparse
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# The title is fitted in the page, once the web font has loaded: one line beside the lotus at 84px or more,
# else the full text column without the lotus, one line or two, never under 56px.
FIT = """<script>
document.fonts.ready.then(() => {
  const h = document.querySelector("h1"), wrap = document.querySelector(".wrap"), lotus = document.querySelector(".lotus");
  h.style.whiteSpace = "nowrap";
  const fits = (px, w) => { h.style.fontSize = px + "px"; return h.scrollWidth <= w; };
  let px = 118;
  while (px > 84 && !fits(px, 590)) px -= 2;
  if (fits(px, 590)) return;
  lotus.style.display = "none";
  for (px = 118; px > 56 && !fits(px, wrap.clientWidth); px -= 2);
  if (fits(px, wrap.clientWidth)) return;
  h.style.whiteSpace = "normal";
  const lines = (n) => { h.style.fontSize = n + "px"; return Math.round(h.getBoundingClientRect().height / (n * 1.1)); };
  for (px = 100; px > 56 && lines(px) > 2; px -= 2);
});
</script>"""


def teacher_short(t):
    return re.split(r"[（(；;，,]", t)[0].strip() if t else None


def card(template, kicker, title, sub):
    t = template.replace('<div class="kicker">佛法學習筆記</div>', f'<div class="kicker">{html.escape(kicker)}</div>')
    t = t.replace("<h1>講經筆記</h1>", f"<h1>{html.escape(title)}</h1>")
    t = t.replace('<div class="sub">學習筆記與完整逐字稿・可直接跳到影片聽法師原講</div>', f'<div class="sub">{html.escape(sub)}</div>')
    return t.replace("</body>", FIT + "</body>")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="redraw every series, not only those without an image")
    args = ap.parse_args()
    template = (ROOT / "scripts" / "og-image.html").read_text(encoding="utf-8")
    for needle in ('<div class="kicker">佛法學習筆記</div>', "<h1>講經筆記</h1>", '<div class="sub">'):
        if needle not in template:
            sys.exit(f"scripts/og-image.html no longer has {needle}; update scripts/og_series.py")
    site = json.loads((ROOT / "content" / "site.json").read_text(encoding="utf-8"))
    made = 0
    for c in site["channels"]:
        for s in c["series"]:
            out = ROOT / "public" / "og" / c["slug"] / f"{s['slug']}.png"
            if out.exists() and not args.all:
                continue
            who = teacher_short(s.get("teacher"))
            kicker = f"{who}講" if who and who.endswith("法師") else c["name"]
            noted = sum(1 for l in s["lessons"] if l.get("has_note"))
            sub = f"{len(s['lessons'])} 講・" + ("學習筆記與完整逐字稿" if noted else "完整逐字稿")
            out.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile("w", suffix=".html", dir=ROOT / "scripts", delete=False, encoding="utf-8") as f:
                f.write(card(template, kicker, f"《{s['name']}》", sub))
            try:
                subprocess.run([CHROME, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1",
                                "--window-size=1200,630", "--virtual-time-budget=8000", f"--screenshot={out}",
                                Path(f.name).as_uri()], check=True, capture_output=True)
            finally:
                Path(f.name).unlink()
            made += 1
            print(out.relative_to(ROOT))
    print(f"{made} image(s) written")


if __name__ == "__main__":
    main()
