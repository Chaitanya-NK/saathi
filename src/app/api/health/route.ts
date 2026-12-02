import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { redis } from "@/server/cache/redis";
import { db } from "@/server/db";
import { publicRoute, json } from "@/server/http/route";
import { qdrant } from "@/server/rag/vector-store";

async function probe(name: string, fn: () => Promise<unknown>) {
  const started = Date.now();
  try {
    await fn();
    return { name, ok: true, ms: Date.now() - started };
  } catch {
    return { name, ok: false, ms: Date.now() - started };
  }
}

/** Liveness plus dependency checks, for uptime monitors. Returns 503 if any dependency is down. */
export const GET = publicRoute(async () => {
  await connection(); // always evaluate at request time
  const checks = await Promise.all([
    probe("database", () => db().execute(sql`select 1`)),
    probe("redis", () => redis().ping()),
    probe("vector-store", () => qdrant().getCollections()),
  ]);
  const ok = checks.every((c) => c.ok);
  return json({ ok, checks }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
});
