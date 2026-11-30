# CLAUDE.md

A static site of Dharma talks. `content/` and `public/data/` are a generated snapshot published from upstream; this repo builds and serves it.

## Model routing

No job in this repo calls a model; the Astro build is deterministic. Do not add a model call here, and do not add an agent under `.claude/agents/`, without a human decision: the notes are reviewed teaching material and must stay as published.

## Rules

- Never hand-edit `content/` or `public/data/`; a change is made upstream and arrives with the next snapshot.
- The 白板 page runs entirely in the browser — never add a model call or a server to it.
- Public voice: page text names the teacher a series follows and never ranks teachers, praises or grades anyone, or describes how material is selected.
- Look: tokens, base, header, page widths and pills come from the shared tiedy theme (`../tamondigital.github.io/theme/`). `src/styles/theme/` and `public/theme/` are synced copies (`npm run theme`) — edit the theme, never the copies. `src/styles/site.css` holds only notes-specific rules. The phone-menu, light/dark and text-size code stays inline in `Base.astro`: the theme's `chrome.js` also highlights the 目次, which `public/scripts/reader.js` already does with the player in mind.
