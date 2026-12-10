// /resume.json: video id → [page, title], for the home page's 繼續 link (player.js keeps "pos:<video id>" in the
// reader's own browser). Fetched only when such a key exists. Generated from the snapshot, like the pages.
import { allLessons, lessonUrl, transcriptUrl, lessonTitle } from "../lib/data";

export function GET() {
  const map: Record<string, [string, string]> = {};
  for (const { s, l, key } of allLessons()) {
    if (!l.video_id) continue;
    map[l.video_id] = [(l.has_note ? lessonUrl : transcriptUrl)(key), lessonTitle(s, l)];
  }
  return new Response(JSON.stringify(map), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
