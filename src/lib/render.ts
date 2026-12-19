// Note markdown -> HTML, with 〔行N〕 citations folded into quiet markers.
import { marked } from "marked";
import { url, sutraData, sutraUrl, entityUrl, hasEntity, cbetaUrl } from "./data";

export interface TocItem { id: string; text: string }

const RANGE = /(?:^|[、，,\s])行(\d+)(?:[-–—／/~～](\d+))?/g;

function citeMarker(inner: string): string {
  const ranges: string[] = [];
  for (const m of ("、" + inner).matchAll(RANGE)) {
    const s = m[1], e = m[2] && Number(m[2]) > Number(s) ? m[2] : s;
    const r = s === e ? s : `${s}-${e}`;
    if (!ranges.includes(r)) ranges.push(r);
  }
  if (!ranges.length) return `〔${inner}〕`;
  const label = "逐字稿 行" + ranges.join("、").replace(/-/g, "–");
  // any words beside the 行 refs ("逐字稿藏經塊") move into the popover
  const rest = inner.replace(RANGE, "").replace(/^[、，,\s]+|[、，,\s]+$/g, "");
  const note = rest ? ` data-note="${rest.replace(/"/g, "&quot;")}"` : "";
  const first = ranges[0].split("-")[0];
  return `<a class="c" href="transcript/#L${first}" data-r="${ranges.join(",")}"${note} aria-label="${label}" title="${label}"></a>`;
}

const sutraId = (name: string) => sutraData.alias[name.split(/[·・〈]/)[0].trim()];

function decorate(html: string): string {
  // text diagrams pad each line with spaces so the 〔行N〕 line up in a column; that only holds if a CJK
  // character is exactly two spaces wide, which the serif font is not. Once the citation is a ● dot the
  // padding is just a ragged gap, so a run of spaces before one goes and the dot sits after its line.
  html = html.replace(/[ 　]{2,}(?=〔行\d)/g, "");
  // brackets standing side by side (〔行17〕〔行21〕) are one place in the note: one dot, every range in its popover
  html = html.replace(/〔行\d[^〕<]*〕(?:[ 　]*〔行\d[^〕<]*〕)*/g, (run) =>
    citeMarker([...run.matchAll(/〔(行\d[^〕<]*)〕/g)].map((m) => m[1]).join("、")));
  // 《sutra》 → sutra index; 〔person〕 / ［place］ → entity page, when one exists
  html = html.replace(/《([^《》<]{1,24})》/g, (m, n) => {
    const id = sutraId(n);
    return id ? `《<a class="ent" href="${sutraUrl(id)}">${n}</a>》` : m;
  });
  html = html.replace(/〔([^〕<]{1,12})〕/g, (m, n) =>
    hasEntity("人物", n) ? `〔<a class="ent" href="${entityUrl("人物", n)}">${n}</a>〕` : m);
  html = html.replace(/［([^］<]{1,16})］/g, (m, n) =>
    hasEntity("地名", n) ? `［<a class="ent" href="${entityUrl("地名", n)}">${n}</a>］` : m);
  html = html.replace(/✓\s*CBETA\s*([TXBJ]\d{4}[A-Z]?)/g,
    (m, id) => `<a class="cbeta" href="${cbetaUrl(id)}" target="_blank" rel="noopener">${m}</a>`);
  html = html.replace(/※/g, '<span class="ref-mark" title="字句或出處與藏經原文有別，見原文對照">※</span>');
  html = html.replace(/href="@\/([^"]*)"/g, (_m, p) => `href="${url(p)}"`);
  return html;
}

export function renderNote(md: string): { html: string; toc: TocItem[] } {
  let html = marked.parse(md, { async: false, gfm: true }) as string;
  const toc: TocItem[] = [];
  let i = 0;
  html = html.replace(/<h2>(.*?)<\/h2>/g, (_m, inner) => {
    const id = `s${++i}`;
    toc.push({ id, text: inner.replace(/<[^>]+>/g, "").replace(/〔行[^〕]*〕/g, "") });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
  return { html: sections(decorate(html)), toc };
}

// each h2 and what follows it becomes a <section class="ns">, which the browser lays out only near the
// view (content-visibility in site.css). Until then it holds a height estimated from its text, so the
// page's length and the place of each heading are close before it renders.
function sections(html: string): string {
  const parts = html.split(/(?=<h2 id=")/);
  return parts.map((part) => {
    if (!part.startsWith("<h2")) return part;
    const text = part.replace(/<[^>]+>/g, "");
    const blocks = (part.match(/<(?:p|li|h3|h4|tr|pre|blockquote|hr)\b/g) ?? []).length;
    const est = Math.round(Math.ceil(text.length / 30) * 34 + blocks * 18 + 80);
    return `<section class="ns" style="contain-intrinsic-size:auto ${est}px">${part}</section>`;
  }).join("");
}

// one transcript line: keep the preprocessor's **entity** bold, escape the rest
export function renderLine(text: string): string {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
}

// one note cell or item shown away from its note (a term page): inline markdown, citations as visible
// 〔逐字稿 行N〕 links into that lesson's transcript — never the note page's relative "transcript/" dots
export function renderCell(md: string, lessonPath: string): string {
  const html = decorate(marked.parseInline(md, { async: false, gfm: true }) as string);
  return html.replace(/<a class="c" href="transcript\/#L(\d+)"[^>]*aria-label="([^"]*)"[^>]*><\/a>/g,
    (_m, line, label) => `<a class="cite-l" href="${lessonPath}transcript/#L${line}">〔${label}〕</a>`);
}
