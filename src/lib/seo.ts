// Metadata for search engines and link previews: meta descriptions, JSON-LD.
import { existsSync } from "node:fs";
import { site, channelLabel, lecturer, url, type Series, type Channel, type Lesson } from "./data";

// a bracket that held only 〔行N〕 citations, once they are dropped: 「（ – 、 – ）」
export const EMPTY_BRACKETS = /[（(][\s–—\-~～、，,;；至]*[）)]/g;

// Search results show roughly 80–100 CJK characters; cut at a sentence end when one falls in range.
export function metaDesc(text: string, n = 100): string {
  // 〔行N〕 transcript citations are markers on the page, noise in a search result; drop any bracket left empty
  const t = (text || "").replace(/\*\*/g, "").replace(/〔行[^〕]*〕|[✓⚠]\s*CBETA\s+[A-Z]{1,2}\d+\w*/g, "").replace(EMPTY_BRACKETS, "")
    .replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const head = t.slice(0, n);
  const stop = Math.max(head.lastIndexOf("。"), head.lastIndexOf("；"), head.lastIndexOf("！"), head.lastIndexOf("？"));
  if (stop < n * 0.5) return head + "…";
  // a cut at 「；」 ends the description mid-sentence: close it as a sentence
  return head[stop] === "；" ? head.slice(0, stop) + "。" : head.slice(0, stop + 1);
}

// absolute URL for a site path that already includes the base (as url() returns)
export const abs = (p: string) => new URL(p, import.meta.env.SITE).href;

export type Crumb = [name: string, path: string];
export const breadcrumbs = (items: Crumb[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
});

// the one WebSite node is tiedy.com's, on the root page; this site is a section of it
export const ROOT_WEBSITE = { "@type": "WebSite", "@id": "https://tiedy.com/#website", name: "tiedy", url: "https://tiedy.com/" };

// with one teacher the section is also known as 「<teacher>講經筆記」
const altName = site.channels.length === 1 ? `${channelLabel(site.channels[0])}${site.title}` : undefined;
export const sectionRef = () => ({
  "@type": "CollectionPage", "@id": abs(import.meta.env.BASE_URL) + "#section", name: site.title, ...(altName && { alternateName: altName }),
  url: abs(import.meta.env.BASE_URL), isPartOf: ROOT_WEBSITE,
});

// tiedy.com's one Organization node (defined on the root page), the author and publisher of the notes
export const siteOrg = () => ({ "@type": "Organization", "@id": "https://tiedy.com/#org", name: "tiedy", url: "https://tiedy.com/" });

// "1:58:33" or "58:33" as ISO 8601 ("PT1H58M33S")
export function isoDuration(d?: string | null): string | undefined {
  const p = (d ?? "").split(":").map(Number);
  if (p.length < 2 || p.length > 3 || p.some(Number.isNaN)) return undefined;
  const [h, m, s] = p.length === 3 ? p : [0, ...p];
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s}S`;
}

// the 法師 who gave the talk, when it was one (see lecturer())
export const teacherNode = (c: Channel, s: Series, l?: Lesson) => {
  const name = lecturer(s, l);
  return name ? { "@type": "Person", name, affiliation: { "@type": "Organization", name: c.name } } : undefined;
};

// entity types as the entity pages declare them
export const entityType = (type: string) => ({ 名相: "DefinedTerm", 人物: "Person", 地名: "Place" } as Record<string, string>)[type] ?? "Thing";

// date: the talk's upload date as the notes and transcripts record it
export const video = (id: string, name: string, o: { date?: string | null; duration?: string | null; description?: string; creator?: object } = {}) => ({
  "@type": "VideoObject",
  name,
  ...(o.description && { description: o.description }),
  url: `https://www.youtube.com/watch?v=${id}`,
  embedUrl: `https://www.youtube.com/embed/${id}`,
  thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  ...(o.date && { uploadDate: o.date }),
  ...(isoDuration(o.duration) && { duration: isoDuration(o.duration) }),
  inLanguage: "zh-Hant",
  ...(o.creator && { creator: o.creator }),
});

// a list of nodes becomes one @graph document
export const graph = (...nodes: object[]) => ({ "@context": "https://schema.org", "@graph": nodes });

// a series' link-preview image (scripts/og_series.py writes public/og/<channel>/<series>.png); the site's og.png without one
export type OgImage = { path: string; alt: string };
export const seriesImage = (c: Channel, s: Series): OgImage => {
  const rel = `og/${c.slug}/${s.slug}.png`;
  const who = lecturer(s);
  return existsSync(`${process.cwd()}/public/${rel}`)
    ? { path: url(rel), alt: `${who ? `${who}講` : ""}《${s.name}》：講經的學習筆記與逐字稿` }
    : { path: url("og.png"), alt: `${site.title}：講經的學習筆記與逐字稿` };
};
