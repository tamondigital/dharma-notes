// /insights.json: how many shards of note cards there are (/insights/<n>.json) and how many cards of each kind.
// The tiedy.com root page reads this, then fetches one shard at random and shows three cards of different kinds.
import { insightCards, shards } from "../lib/insights";

export function GET() {
  const kinds: Record<string, number> = {};
  for (const c of insightCards()) kinds[c.k] = (kinds[c.k] ?? 0) + 1;
  return new Response(JSON.stringify({ shards: shards().length, kinds }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
