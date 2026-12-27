import { beforeEach, expect, test, vi } from "vitest";
import { signInWithEmail } from "./actions";

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock("@/auth", () => ({ signIn }));
vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

function submit(email: string) {
  const form = new FormData();
  form.set("email", email);
  form.set("callbackUrl", "/app/upload");
  return signInWithEmail(form);
}

beforeEach(() => signIn.mockReset());

test("goes straight to the check-email page once the email is sent", async () => {
  signIn.mockResolvedValue("http://localhost:3000/api/auth/verify-request?provider=nodemailer");
  await expect(submit("a@b.test")).rejects.toThrow(/^redirect \/signin\/check-email$/);
});

test("does not claim an email was sent when sending failed", async () => {
  signIn.mockResolvedValue("http://localhost:3000/signin?error=Configuration");
  await expect(submit("a@b.test")).rejects.toThrow(
    "redirect /signin?error=Configuration&callbackUrl=%2Fapp%2Fupload",
  );
});

test("refuses an invalid address without sending anything", async () => {
  await expect(submit("nope")).rejects.toThrow("redirect /signin?error=InvalidEmail");
  expect(signIn).not.toHaveBeenCalled();
});
