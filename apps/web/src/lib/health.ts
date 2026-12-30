import type { HealthResponse, ServiceStatus } from "@nexa/shared";

type Check = () => Promise<unknown>;

async function runCheck(name: string, check: Check, timeoutMs: number): Promise<ServiceStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${timeoutMs} ms`)), timeoutMs);
  });
  try {
    await Promise.race([check(), timeout]);
    return "up";
  } catch (error) {
    // Details stay in the server log. The response only says "down".
    console.error(`Health check failed for ${name}:`, error);
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth(
  checks: { postgres: Check; redis: Check },
  timeoutMs = 5_000,
): Promise<HealthResponse> {
  const [postgres, redis] = await Promise.all([
    runCheck("postgres", checks.postgres, timeoutMs),
    runCheck("redis", checks.redis, timeoutMs),
  ]);
  const healthy = postgres === "up" && redis === "up";
  return { status: healthy ? "ok" : "degraded", services: { postgres, redis } };
}
