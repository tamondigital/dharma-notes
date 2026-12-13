# 講經筆記

A static site of Dharma talks: study notes (學習筆記), full transcripts (逐字稿), related talks, a 名相/人物/地名 index, a sutra index and client-side search. No database or server is needed.

## How it works

```
content/ + public/data/  ──astro build + pagefind──▶  dist/
```

`content/` (notes, per-talk data, indexes, `site.json`) and `public/data/` (transcripts, 白板 data) are a generated snapshot, published from the upstream study-notes pipeline. Never edit them by hand: a change is made upstream and arrives with the next snapshot. CI builds from the committed snapshot.

Where a teacher's recitation differs from the canon in wording or source, the notes show the canonical text and its CBETA source with a neutral **※**, never as a mistake.

### `scripts/subset_font.py`

The body serif, Noto Serif TC (variable weight, `fonts/NotoSerifTC[wght].ttf`, SIL OFL in `fonts/OFL.txt`), is cut down at build time to the characters the built pages use. That makes one woff2 of about 2 MB that every page shares, written to `dist/fonts/` with its `@font-face` CSS. A new character in the notes is in the font from the next build. On a first visit the page loads the font after the page itself has loaded, and once the font is cached it is applied at once. `npm run dev` has no font file, so text shows in the fallback serif.

It needs `fontTools` (`requirements.txt`). Run once per clone: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`. The script re-runs itself under `.venv`. CI installs the same requirements.

### 白板

The 白板 page (`/board/`) lets a visitor put note cards on a whiteboard, expand them and find every path between two terms, all in the browser: no server, no model. Its data, built from the published notes, is:

- `public/data/board/index.json`: each indexed term's blocks, best first; the curated relations; the CBETA map; the lesson offsets.
- `public/data/board/b/<channel>/<series>/<NN>.json`: one lesson's blocks (note text cut on its own `〔行NNN〕`), fetched only when a card from it is shown.

Only series taught by a teacher in `TEACHERS` are included (now 體佛法師). On a phone (≤ 800 px) the cards and the board each fill the screen, switched by 卡片 / 白板 tabs; the board pinch-zooms and **全部** fits every card in view; the file tools fold into **⋯**. A term outside the index is found through Pagefind, so it works after `npm run build`, not under `npm run dev`. A visitor's boards stay in their browser: localStorage keys `dharma-notes:board:current` (the board on screen, saved on every change) and `dharma-notes:board:saved` (boards saved by name). They never reach a server, are per browser and device, and are lost if the visitor clears the site's data; **下載** / **開啟檔案** move a board between devices.

### Note cards for the root page

`src/lib/insights.ts` cuts short cards out of the notes at build time: each `###` story of §4 故事・公案, each row of the §7 譬喻 table, each bold-led item of §11 日常實踐, and the tables (4+ rows) and diagrams of §8 and §10. A card is the note's own text, `〔行NNN〕` and name markup removed and trimmed at a sentence end, and links to its place in the note (`#hl=`) and to the transcript line of its first citation. `/insights.json` gives the shard count and the cards per kind; `/insights/<n>.json` holds about 150 cards each, mixed by a hash of the card's place, so the root page fetches one small file and shows three cards of different kinds. A story told in several talks is one card: the same name before the first ——／：「, and the rest missing from one title or sharing a two-character run with the other (百丈野狐 told ten times is one card; different stories about 廣欽老和尚 stay apart), with `more` listing the other talks, each with its own title, text and links, so the root page can lay the tellings side by side. An analogy groups only by its exact image (鏡子與影像 used in 28 talks is one card), since the same image often makes a different point. An image named in many wordings is one family (`FAMILIES` in `src/lib/insights.ts`): every 鏡子 / 鏡照 / 鏡中影 … mirror is one card, used in 138 talks; 鏡上痕, 磨鏡 and 鏡中花 stay their own. No model and no export step: a new note brings its cards with the next build.

### Search-engine metadata

- **Lesson pages** carry an `Article` (author and publisher: the site) with `datePublished` (the note's `generated.at`) and `dateModified` (its latest `verified` gate run). Both are in `content/site.json` as `published` and `modified`.
- **The sitemap** gives a lesson and its transcript that date as `<lastmod>`, and a series its newest lesson's date (`astro.config.mjs`).
- **The video** shows its thumbnail, a link to YouTube, until the reader presses play. Only then does YouTube's player load (`public/scripts/player.js`).

## Commands

```sh
npm run dev       # local dev server (no subset font: fallback serif)
npm run build     # astro build + font subset + sitemap + pagefind index → dist/
npm run preview   # serve dist/ at http://localhost:4321/dharma-notes/
npm run index:dev # after a build: copy the search index into public/ so search works under `npm run dev`
```

`content/` and `public/data/` arrive as a committed snapshot; CI builds from it.

## Routes

| Route | Page |
|---|---|
| `/` | Home: channels and their series |
| `/<channel>/<series>/` | Table of contents for a series |
| `/<channel>/<series>/<NN>/` | Note reader |
| `/<channel>/<series>/<NN>/transcript/` | Transcript |
| `/e/`, `/e/<名相\|人物\|地名>/<name>/` | Name index and name pages |
| `/sutra/`, `/sutra/<CBETA id>/` | Sutra index and sutra pages |
| `/search/` | Search |
| `/board/` | 白板: whiteboard of note cards, paths between terms (in the browser, no AI) |
| `/guide/` | Reading guide (閱讀說明) |
| `/about/` | About the project (關於本站): principles, pipeline, usage notice |
| `/insights.json`, `/insights/<n>.json` | Note cards for the tiedy.com root page (see below) |
| `/sitemap-index.xml` | Sitemap |

## Deploy

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages on every push to `main`. To set it up, go to Settings → Pages and set Source to "GitHub Actions". The base path is `/dharma-notes` (see `astro.config.mjs`). The site is served at https://tiedy.com/dharma-notes/: `tiedy.com` is the custom domain of the `tamondigital.github.io` root repo, so every project site appears under it, and old github.io URLs redirect there.

## Link-preview images

Every page shares a 1200×630 card. A series' pages (its table of contents, notes and transcripts) use `public/og/<channel>/<series>.png`; every other page, and a series without one, uses `public/og.png`. `python3 scripts/og_series.py` draws the missing series cards from `scripts/og-image.html` with headless Chrome (`--all` redraws every one); run it after a snapshot that adds or renames a series and commit `public/og/` with the snapshot.

## Links to the English translations

`translations.json` (CBETA id → page URL and English title) is written by mani's translations export with each dharma-translations snapshot; commit it here with that snapshot. A series whose home sutra has a translation, that sutra's page, and `llms.txt` link to it. Without the file the build links nothing.
