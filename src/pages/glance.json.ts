// /glance.json: a small summary for the tiedy.com root page, which fetches it to show what is inside the notes
// (the series and a few 名相) without copying them into its own HTML. Generated from the snapshot, like the pages.
import { site, entities, seriesUrl, entityUrl, channelLabel } from "../lib/data";

export function GET() {
  const series = site.channels.flatMap((c) => c.series
    .filter((s) => s.lessons.some((l) => l.has_note))
    .map((s) => ({ name: s.name, by: channelLabel(c), url: seriesUrl(c, s), n: s.lessons.filter((l) => l.has_note).length })));
  const terms = Object.entries(entities["名相"] ?? {})
    .sort((a, b) => b[1].talks.length - a[1].talks.length || a[0].localeCompare(b[0]))
    .slice(0, 120)
    .map(([name, e]) => ({ name, url: entityUrl("名相", name), talks: e.talks.length }));
  return new Response(JSON.stringify({ series, terms }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
