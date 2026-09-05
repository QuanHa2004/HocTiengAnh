import { queryOne, type Row } from "@/lib/db";
import { ok, route } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const started = Date.now();
  const row = await queryOne<Row & { ok: number }>("SELECT 1 AS ok");

  return ok({
    status: row?.ok === 1 ? "healthy" : "degraded",
    database: row?.ok === 1 ? "up" : "down",
    latencyMs: Date.now() - started,
  });
});
