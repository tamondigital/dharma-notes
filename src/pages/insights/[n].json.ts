// /insights/<n>.json: one shard of note cards (src/lib/insights.ts), about 150 of every kind mixed.
import { shards } from "../../lib/insights";

export function getStaticPaths() {
  return shards().map((_, n) => ({ params: { n: String(n) } }));
}

export function GET({ params }: { params: { n: string } }) {
  return new Response(JSON.stringify(shards()[Number(params.n)]), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
