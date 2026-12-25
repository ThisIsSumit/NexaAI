import { checkHealth } from "@/lib/health";
import { getDb, getRedis } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const health = await checkHealth({
    postgres: async () => getDb().pool.query("select 1"),
    redis: async () => getRedis().ping(),
  });
  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
