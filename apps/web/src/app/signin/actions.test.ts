import { createTestDatabase } from "@nexa/db/testing";
import { afterAll, beforeAll, beforeEach, expect, it, vi, type Mock } from "vitest";
import {
  forgotPassword,
  resendCode,
  resetPassword,
  signInWithPassword,
  signUpWithPassword,
  verifyEmail,
} from "./actions";

const mocks = vi.hoisted(
  (): {
    db?: unknown;
    dbError?: Error;
    reportError: Mock;
    setCookie: Mock;
    uses: Map<string, number>;
    jar: Map<string, string>;
    sendEmail: Mock<(email: { to: string; subject: string }) => Promise<void>>;
  } => ({
    db: undefined,
    dbError: undefined,
    reportError: vi.fn(),
    setCookie: vi.fn(),
    uses: new Map(),
    jar: new Map(),
    sendEmail: vi.fn(() => Promise.resolve()),
  }),
);
vi.mock("@/auth", () => ({
  SESSION_COOKIE: () => "session",
  usesHttps: () => true,
  signIn: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => (mocks.jar.has(name) ? { value: mocks.jar.get(name) } : undefined),
      delete: (name: string) => mocks.jar.delete(name),
      set(name: string, value: string, options: unknown) {
        mocks.jar.set(name, value);
        if (name === "session") mocks.setCookie(name, value, options);
      },
    }),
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
vi.mock("@/lib/email", () => ({ sendEmail: mocks.sendEmail }));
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
  mocks.jar.clear();
  mocks.sendEmail.mockClear();
  mocks.dbError = undefined;
  mocks.reportError.mockClear();
  mocks.setCookie.mockClear();
});

function fields(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}
const form = (email: string, password: string, callbackUrl = "/app/upload") =>
  fields({ email, password, callbackUrl });

/** The code in the newest email. */
const lastCode = () => /^\d{6}/.exec(mocks.sendEmail.mock.lastCall![0].subject)![0];
const wrongCode = () => (lastCode() === "000000" ? "111111" : "000000");

it("signs up, then signs in, with a cookie that scripts cannot read", async () => {
  await expect(signUpWithPassword({}, form("me@a.test", "long enough"))).rejects.toThrow(
    /^redirect \/verify$/,
  );
  expect(mocks.setCookie).not.toHaveBeenCalled();
  expect(mocks.sendEmail.mock.lastCall![0].to).toBe("me@a.test");
  expect((await verifyEmail({}, fields({ code: wrongCode() }))).error).toMatch(/wrong or has/);
  const pasted = ` ${lastCode().slice(0, 3)} ${lastCode().slice(3)} `;
  await expect(verifyEmail({}, fields({ code: pasted }))).rejects.toThrow(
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

it("asks an unconfirmed account for a code, even with the right password", async () => {
  await expect(signUpWithPassword({}, form("slow@a.test", "long enough"))).rejects.toThrow(
    "/verify",
  );
  const first = lastCode();
  await expect(signInWithPassword({}, form("slow@a.test", "long enough"))).rejects.toThrow(
    /^redirect \/verify$/,
  );
  expect(mocks.setCookie).not.toHaveBeenCalled();
  expect((await resendCode({}, fields({ purpose: "verify" }))).notice).toMatch(/new code/);
  expect(mocks.sendEmail).toHaveBeenCalledTimes(3);
  if (first !== lastCode())
    expect((await verifyEmail({}, fields({ code: first }))).error).toMatch(/wrong or has/);
  await expect(verifyEmail({}, fields({ code: lastCode() }))).rejects.toThrow("/app/upload");
});

it("changes a forgotten password with an emailed code", async () => {
  await expect(
    forgotPassword({}, fields({ email: "me@a.test", callbackUrl: "/app" })),
  ).rejects.toThrow(/^redirect \/reset$/);
  const code = lastCode();
  // A password that is too short does not use up the code.
  expect(await resetPassword({}, fields({ code, password: "short" }))).toMatchObject({ code });
  await expect(resetPassword({}, fields({ code, password: "brand new one" }))).rejects.toThrow(
    /^redirect \/app$/,
  );
  expect((await signInWithPassword({}, form("me@a.test", "long enough"))).error).toMatch(/Wrong/);
  await expect(signInWithPassword({}, form("me@a.test", "brand new one"))).rejects.toThrow("/app");
});

it("answers the same for an address without an account, and emails nobody", async () => {
  await expect(forgotPassword({}, fields({ email: "nobody@a.test" }))).rejects.toThrow(
    /^redirect \/reset$/,
  );
  expect(mocks.sendEmail).not.toHaveBeenCalled();
});

it("does not accept a reset code for confirming, or the other way round", async () => {
  await expect(forgotPassword({}, fields({ email: "me@a.test" }))).rejects.toThrow("/reset");
  expect((await verifyEmail({}, fields({ code: lastCode() }))).error).toMatch(/expired/);
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it("stops guessing codes, even with the right one, and limits emails", async () => {
  await expect(forgotPassword({}, fields({ email: "me@a.test" }))).rejects.toThrow("/reset");
  const attempt = (code: string) => resetPassword({}, fields({ code, password: "brand new two" }));
  for (let guess = 0; guess < 5; guess += 1) await attempt(wrongCode());
  expect((await attempt(lastCode())).error).toMatch(/Too many tries/);
  for (let more = 0; more < 4; more += 1) await resendCode({}, fields({ purpose: "reset" }));
  expect((await resendCode({}, fields({ purpose: "reset" }))).error).toMatch(/several codes/);
  expect(mocks.sendEmail).toHaveBeenCalledTimes(5);
});

it("says so when the email cannot be sent", async () => {
  mocks.sendEmail.mockRejectedValueOnce(new Error("Brevo answered 401"));
  const state = await forgotPassword({}, fields({ email: "me@a.test" }));
  expect(state.error).toMatch(/couldn't send the email/);
  expect(mocks.reportError).toHaveBeenCalledWith("Email failed", expect.any(Error));
});
