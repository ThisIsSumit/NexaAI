export const QUESTION_LIMIT = 30;
export const WINDOW_SECONDS = 10 * 60;

/** The part of Redis this needs. */
export interface CounterStore {
  multi(): {
    set(key: string, value: number, mode: "EX", seconds: number, condition: "NX"): unknown;
    incr(key: string): unknown;
    ttl(key: string): unknown;
    exec(): Promise<[Error | null, unknown][] | null>;
  };
}

/** Counts a question. Returns the seconds to wait when the user is over the limit, or null. */
export async function overLimit(redis: CounterStore, userId: string): Promise<number | null> {
  const key = `nexa:questions:${userId}`;
  try {
    // Creating the counter together with its expiry means it can never be left without one.
    const transaction = redis.multi();
    transaction.set(key, 0, "EX", WINDOW_SECONDS, "NX");
    transaction.incr(key);
    transaction.ttl(key);
    const results = (await transaction.exec()) ?? [];
    for (const [error] of results) if (error) throw error;
    const [, count, ttl] = results.map(([, value]) => Number(value));
    return count! > QUESTION_LIMIT ? Math.max(1, ttl!) : null;
  } catch (error) {
    // Losing Redis should not also take chat down.
    console.error("Could not check the question limit:", error);
    return null;
  }
}

export function limitMessage(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return `You've asked ${QUESTION_LIMIT} questions in 10 minutes, which is the limit. You can ask again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`;
}
