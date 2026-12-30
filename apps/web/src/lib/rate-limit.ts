import { ApiError } from "./api-error";

export interface Limit {
  /** Part of the Redis key, so each limit counts on its own. */
  name: string;
  max: number;
  seconds: number;
  /** Shown when the limit is reached, followed by when to try again. */
  message: string;
  /** Refuse when Redis cannot count. Otherwise losing Redis would not stop anyone. */
  strict?: boolean;
}

const TEN_MINUTES = 10 * 60;
const HOUR = 60 * 60;

export const limits = {
  questions: {
    name: "questions",
    max: 30,
    seconds: TEN_MINUTES,
    message: "You've asked 30 questions in 10 minutes, which is the limit.",
  },
  uploads: {
    name: "uploads",
    max: 40,
    seconds: HOUR,
    message: "You've added 40 files in an hour, which is the limit.",
  },
  /** Counts retries as well, because every run uses embedding tokens. */
  processing: {
    name: "processing",
    max: 60,
    seconds: HOUR,
    message: "You've processed 60 files in an hour, which is the limit.",
  },
  /** For each visitor. */
  signIns: {
    name: "sign-ins",
    max: 30,
    seconds: TEN_MINUTES,
    message: "Too many tries.",
  },
  /** For each account, whoever is trying. */
  signInsPerAccount: {
    name: "sign-ins-account",
    max: 10,
    seconds: TEN_MINUTES,
    message: "Too many tries for this account.",
  },
  signUps: {
    name: "sign-ups",
    max: 10,
    seconds: HOUR,
    message: "Too many new accounts from here.",
  },
  /** Emails to each address, so nobody can flood an inbox or use up the email allowance. */
  codeEmails: {
    name: "code-emails",
    max: 5,
    seconds: HOUR,
    message: "We've sent several codes to this address.",
    strict: true,
  },
  /** For each visitor, whichever addresses they enter. */
  codeEmailsPerVisitor: {
    name: "code-emails-visitor",
    max: 20,
    seconds: HOUR,
    message: "You've asked for too many codes.",
    strict: true,
  },
  /** Guesses for each account. A code has a million values and lasts 10 minutes. */
  codeTries: {
    name: "code-tries",
    max: 5,
    seconds: TEN_MINUTES,
    message: "Too many tries.",
    strict: true,
  },
  /** For each visitor of the public demo. */
  demoQuestions: {
    name: "demo-questions",
    max: 10,
    seconds: TEN_MINUTES,
    message: "The demo allows 10 questions in 10 minutes. Sign in to ask more.",
    strict: true,
  },
  /** For all visitors together, so the demo cannot use up the API keys. */
  demoTotal: {
    name: "demo-total",
    max: 200,
    seconds: 24 * HOUR,
    message: "The demo has answered all its questions for today. Sign in to ask more.",
    strict: true,
  },
} satisfies Record<string, Limit>;

/** The part of Redis this needs. */
export interface CounterStore {
  multi(): {
    set(key: string, value: number, mode: "EX", seconds: number, condition: "NX"): unknown;
    incr(key: string): unknown;
    ttl(key: string): unknown;
    exec(): Promise<[Error | null, unknown][] | null>;
  };
}

/** Counts one use. Returns the seconds to wait when that is over the limit, or null. */
export async function overLimit(
  redis: CounterStore,
  { name, max, seconds, strict }: Limit,
  id: string,
): Promise<number | null> {
  const key = `nexa:${name}:${id}`;
  try {
    // Creating the counter together with its expiry means it can never be left without one.
    const transaction = redis.multi();
    transaction.set(key, 0, "EX", seconds, "NX");
    transaction.incr(key);
    transaction.ttl(key);
    const results = (await transaction.exec()) ?? [];
    for (const [error] of results) if (error) throw error;
    const [, count, ttl] = results.map(([, value]) => Number(value));
    return count! > max ? Math.max(1, ttl!) : null;
  } catch (error) {
    console.error(`Could not check the ${name} limit:`, error);
    if (strict) throw new ApiError(503, "This is unavailable right now. Please try again.");
    // Losing Redis should not also take the app down.
    return null;
  }
}

function waitFor(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  if (minutes === 1) return "a minute";
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}

/** Counts one use, and answers 429 when that is over the limit. */
export async function enforceLimit(redis: CounterStore, limit: Limit, id: string) {
  const wait = await overLimit(redis, limit, id);
  if (wait !== null)
    throw new ApiError(429, `${limit.message} You can try again in ${waitFor(wait)}.`);
}
