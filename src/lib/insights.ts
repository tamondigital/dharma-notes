// Short cards cut from the published notes — 故事 (§4), 譬喻 (§7 rows), 實踐 (§11 items), 表 and 圖 (tables and
// diagrams of §8 and §10) — for the tiedy.com root page, which shows a few at random. Every card is the note's own
// text, trimmed at a sentence end, and links to its place in the note (`at`) and in the talk (`talk`). Only lessons
// whose series a 法師 taught.
import { allLessons, noteMarkdown, lessonUrl, transcriptUrl, lessonTitle, lecturer, hlHash, plain } from "./data";

export type Card = {
  k: "故事" | "譬喻" | "實踐" | "表" | "圖";
  t: string;            // title
  x?: string;           // text
  of?: string;          // 譬喻: what it illustrates
  rows?: string[][];    // 表: header row first
  pre?: string;         // 圖: the diagram as drawn
  at: string;           // the place in the note
  talk?: string;        // the place in the transcript, from the first 〔行NNN〕
  from: string;         // lesson title
  by: string;           // teacher
};

const CITE = /〔行[^〕]*〕/g;
const firstLine = (s: string) => s.match(/〔行(\d+)/)?.[1];
// 〔名〕 and ［地名］ are the notes' name markup: the card shows the name alone
const clean = (s: string) => plain(s).replace(CITE, "").replace(/〔([^〕]+)〕|［([^］]+)］/g, "$1$2").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`/g, "").replace(/\s+/g, " ").trim();

// up to n characters, cut at the last sentence end inside them; a text with none that fits is cut at n with …
function trim(s: string, n: number): string {
  if (s.length <= n) return s;
  const head = s.slice(0, n);
  const end = Math.max(...["。", "！", "？", "」"].map((p) => head.lastIndexOf(p)));
  return end >= n * 0.4 ? head.slice(0, end + 1) : head + "…";
}

// "## 4. 故事・公案（全篇敘事）" → { "4": body }
function sections(md: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of md.split(/^(?=## )/m)) {
    const m = part.match(/^## (\d+)\./);
    if (m) out[m[1]] = part.slice(part.indexOf("\n") + 1);
  }
  return out;
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isRule = (row: string) => /^\|[\s:|-]+\|?\s*$/.test(row.trim());

// the tables of a section: [heading above it, rows], rule line dropped
function tables(body: string): [string, string[][]][] {
  const out: [string, string[][]][] = [];
  let heading = "", rows: string[][] = [];
  const flush = () => { if (rows.length) out.push([heading, rows]); rows = []; };
  for (const line of body.split("\n")) {
    if (line.startsWith("|")) { if (!isRule(line)) rows.push(cells(line)); continue; }
    flush();
    const h = line.match(/^#{3,4} (.+)/);
    if (h) heading = h[1];
  }
  flush();
  return out;
}

function stories(body: string, base: Omit<Card, "k" | "t" | "at">, url: string): Card[] {
  const out: Card[] = [];
  const lines = body.split("\n");
  const head = (l: string) => l.match(/^### (.+)/)?.[1] ?? (/^\*\*[^*]+\*\*\s*$/.test(l.trim()) ? l.trim() : null);
  for (let i = 0; i < lines.length; i++) {
    const h = head(lines[i]);
    if (!h) continue;
    const para: string[] = [];
    for (let j = i + 1; j < lines.length && !head(lines[j]) && !lines[j].startsWith("---"); j++) {
      if (lines[j].trim() && !lines[j].startsWith("|") && !lines[j].startsWith("```")) para.push(lines[j]);
      else if (para.length && !lines[j].trim()) break;
    }
    const raw = para.join(" ").replace(/^>\s*/, "");
    const x = trim(clean(raw), 150), t = title(h);
    if (x.length < 30 || !t) continue;
    out.push({ k: "故事", t, x, at: url + hlHash([t]), ...base, talk: line(base, raw) });
  }
  return out;
}

const line = (b: { talk?: string }, raw: string) => { const n = firstLine(raw); return n && b.talk ? `${b.talk}#L${n}` : undefined; };

function analogies(body: string, base: Omit<Card, "k" | "t" | "at">, url: string): Card[] {
  const out: Card[] = [];
  for (const [, rows] of tables(body)) {
    const [hd, ...data] = rows;
    const iT = hd.findIndex((c) => c.includes("譬喻")), iOf = hd.findIndex((c) => c.includes("概念"));
    const iX = hd.findIndex((c) => c.includes("對應") || c.includes("關係"));
    if (iT < 0 || iX < 0) continue;
    for (const r of data) {
      const t = title(r[iT] ?? ""), x = trim(clean(r[iX] ?? ""), 120), of = iOf >= 0 ? trim(clean(r[iOf] ?? ""), 60) : undefined;
      if (!t || x.length < 15) continue;
      out.push({ k: "譬喻", t, of, x, at: url + hlHash([t]), ...base, talk: line(base, r.join(" ")) });
    }
  }
  return out;
}

function practices(body: string, base: Omit<Card, "k" | "t" | "at">, url: string): Card[] {
  const out: Card[] = [];
  for (const l of body.split("\n")) {
    const m = l.match(/^(?:-|\d+\.)\s+\*\*([^*]+)\*\*[：:]?\s*(.*)$/);
    if (!m) continue;
    const t = title(m[1]), x = trim(clean(m[2]), 140);
    if (!t || x.length < 15) continue;
    out.push({ k: "實踐", t, x, at: url + hlHash([t]), ...base, talk: line(base, m[2]) });
  }
  return out;
}

function figures(body: string, base: Omit<Card, "k" | "t" | "at">, url: string): Card[] {
  const out: Card[] = [];
  for (const [h, rows] of tables(body)) {
    if (rows.length < 4 || rows[0].length < 2 || rows[0].length > 5) continue;
    const t = title(h);
    if (!t) continue;
    // a column of nothing but 〔行〕 citations is empty once they are cut
    const keep = rows[0].map((_, i) => rows.slice(1).some((r) => clean(r[i] ?? "")));
    const shown = rows.slice(0, 9).map((r) => r.filter((_, i) => keep[i]).map((c) => trim(clean(c), 40)));
    out.push({ k: "表", t, rows: shown, at: url + hlHash([t]), ...base, talk: line(base, rows.flat().join(" ")) });
  }
  const re = /^#{3,4} (.+)$|^```[^\n]*\n([\s\S]*?)^```/gm;
  let heading = "", m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    if (m[1]) { heading = m[1]; continue; }
    const pre = m[2].replace(/\s+$/, "");
    const n = pre.split("\n").length, t = title(heading);
    if (!t || n < 3 || n > 28 || Math.max(...pre.split("\n").map((l) => l.length)) > 48) continue;
    out.push({ k: "圖", t, pre: pre.replace(CITE, ""), at: url + hlHash([t]), ...base, talk: line(base, pre) });
  }
  return out;
}

// leading "3." / "A" / "8.1" numbering of a heading, and a trailing full stop
const title = (s: string) => clean(s).replace(/^[\dA-Z]+(?:[-.、．][\dA-Z]+)*[.、．]?\s+/, "").replace(/[。：:]$/, "");

let _cards: Card[] | null = null;
export function insightCards(): Card[] {
  if (_cards) return _cards;
  const cards: Card[] = [];
  for (const { s, l, key } of allLessons()) {
    const by = lecturer(s);
    if (!l.has_note || !by) continue;
    const sec = sections(noteMarkdown(key)), url = lessonUrl(key);
    const base = { from: lessonTitle(s, l), by, talk: l.has_transcript ? transcriptUrl(key) : undefined };
    if (sec["4"]) cards.push(...stories(sec["4"], base, url));
    if (sec["7"]) cards.push(...analogies(sec["7"], base, url));
    if (sec["11"]) cards.push(...practices(sec["11"], base, url));
    for (const n of ["8", "10"]) if (sec[n]) cards.push(...figures(sec[n], base, url));
  }
  return (_cards = cards);
}

// a card's shard: a hash of its place, so a build puts each card where the last one did and every shard mixes kinds
export const SHARD = 150;
export function shards(): Card[][] {
  const cards = insightCards(), n = Math.max(1, Math.ceil(cards.length / SHARD));
  const out: Card[][] = Array.from({ length: n }, () => []);
  for (const c of cards) {
    let h = 2166136261;
    for (let i = 0; i < c.at.length; i++) h = Math.imul(h ^ c.at.charCodeAt(i), 16777619);
    out[(h >>> 0) % n].push(c);
  }
  return out;
}
