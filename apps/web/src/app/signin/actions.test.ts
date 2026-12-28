import { createTestDatabase } from "@nexa/db/testing";
import { afterAll, beforeAll, beforeEach, expect, it, vi, type Mock } from "vitest";
import { signInWithPassword, signUpWithPassword } from "./actions";

const mocks = vi.hoisted(
  (): {
    db?: unknown;
    dbError?: Error;
    reportError: Mock;
    setCookie: Mock;
    uses: Map<string, number>;
  } => ({
    db: undefined,
    dbError: undefined,
    reportError: vi.fn(),
    setCookie: vi.fn(),
    uses: new Map(),
  }),
);
vi.mock("@/auth", () => ({
  SESSION_COOKIE: () => "session",
  usesHttps: () => true,
  signIn: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ set: mocks.setCookie }),
  headers: () => Promise.resolve(new Headers({ "x-real-ip": "1.2.3.4" })),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/lib/services", () => ({
  getDb: () => {
    if (mocks.dbError) throw mocks.dbError;
    return { db: mocks.db };
  },
  getRedis: () => ({
    multi() {
      let count = 0;
      return {
        set: () => undefined,
        ttl: () => undefined,
        incr(key: string) {
          count = (mocks.uses.get(key) ?? 0) + 1;
          mocks.uses.set(key, count);
        },
        exec: () =>
          Promise.resolve([
            [null, "OK"],
            [null, count],
            [null, 60],
          ]),
      };
    },
  }),
}));
vi.mock("@/lib/report", () => ({ reportError: mocks.reportError }));

// Hashing is slow on purpose, and slower while other tests run.
vi.setConfig({ testTimeout: 30_000 });

let database: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  database = await createTestDatabase();
  mocks.db = database.db;
}, 60_000);
afterAll(() => database.client.close());
beforeEach(() => {
  mocks.uses.clear();
  mocks.dbError = undefined;
  mocks.reportError.mockClear();
  mocks.setCookie.mockClear();
});

function form(email: string, password: string, callbackUrl = "/app/upload") {
  const data = new FormData();
  for (const [name, value] of Object.entries({ email, password, callbackUrl }))
    data.set(name, value);
  return data;
}

it("signs up, then signs in, with a cookie that scripts cannot read", async () => {
  await expect(signUpWithPassword({}, form("me@a.test", "long enough"))).rejects.toThrow(
    /^redirect \/app\/upload$/,
  );
  await expect(
    signInWithPassword({}, form("ME@a.test", "long enough", "https://evil.test")),
  ).rejects.toThrow(/^redirect \/app$/);
  expect(mocks.setCookie).toHaveBeenCalledTimes(2);
  expect(mocks.setCookie).toHaveBeenLastCalledWith(
    "session",
    expect.stringMatching(/^[\w-]{43}$/),
    expect.objectContaining({ httpOnly: true, secure: true, sameSite: "lax" }),
  );
});

it("gives the same answer for a wrong password and an unknown email", async () => {
  const wrong = await signInWithPassword({}, form("me@a.test", "not this one"));
  const unknown = await signInWithPassword({}, form("nobody@a.test", "not this one"));
  expect(wrong).toEqual({ email: "me@a.test", error: "Wrong email or password." });
  expect(unknown.error).toBe(wrong.error);
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it("shows a service error instead of leaving account requests without feedback", async () => {
  mocks.dbError = new Error("database unavailable");
  await expect(signUpWithPassword({}, form("new@a.test", "long enough"))).resolves.toEqual({
    email: "new@a.test",
    error: "The account service is temporarily unavailable. Please try again.",
  });
  await expect(signInWithPassword({}, form("me@a.test", "long enough"))).resolves.toEqual({
    email: "me@a.test",
    error: "The account service is temporarily unavailable. Please try again.",
  });
  expect(mocks.reportError).toHaveBeenCalledWith("Sign-in failed", mocks.dbError);
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it("refuses a taken address, and a short password", async () => {
  expect((await signUpWithPassword({}, form("me@a.test", "long enough"))).error).toMatch(/already/);
  expect((await signUpWithPassword({}, form("new@a.test", "short"))).error).toMatch(/at least 8/);
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it("stops guessing, even with the right password", async () => {
  for (let guess = 0; guess < 10; guess += 1)
    await signInWithPassword({}, form("me@a.test", `guess ${guess}`));
  expect((await signInWithPassword({}, form("me@a.test", "long enough"))).error).toMatch(
    /Too many tries/,
  );
  expect(mocks.setCookie).not.toHaveBeenCalled();
});
