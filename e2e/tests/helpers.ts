import { expect, type Page } from "@playwright/test";
import { AI_PORT, PASSWORD } from "../env";

export const newEmail = (name: string) => `${name}-${Date.now()}@e2e.test`;

async function submit(page: Page, email: string, button: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: button }).click();
}

/** Reads the newest code from the stand-in for Brevo. */
export async function emailedCode(email: string) {
  const query = new URLSearchParams({ codeFor: email }).toString();
  const code = await (await fetch(`http://127.0.0.1:${AI_PORT}/?${query}`)).text();
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

export async function signUp(page: Page, email: string) {
  await page.goto("/signin?callbackUrl=/app/upload");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await submit(page, email, "Create account");
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("6-digit code").fill(await emailedCode(email));
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page).toHaveURL(/\/app\/upload$/);
}

export async function signIn(page: Page, email: string, callbackUrl = "/app") {
  await page.goto(`/signin?callbackUrl=${callbackUrl}`);
  await submit(page, email, "Sign in");
}

/** Asks, opens the first citation, and checks that its words are marked and on the screen. */
export async function askAndOpenCitation(page: Page, question: string, quoted: RegExp) {
  await page.getByRole("textbox", { name: /ask/i }).fill(question);
  await page.keyboard.press("Enter");
  const log = page.getByRole("log");
  await expect(log).toContainText(quoted);
  await log.getByRole("button", { name: "Show source 1" }).last().click();

  const mark = page.locator("[data-highlight]").first();
  await expect(mark).toBeVisible();
  await expect(mark).toBeInViewport();
  // The rectangle has to cover the quoted words, not just any place on the page.
  await expect(async () => {
    const box = (await mark.boundingBox())!;
    const text = await page.evaluate(({ x, y, width, height }) => {
      const covered = Array.from(document.querySelectorAll(".textLayer span")).filter((span) => {
        const rect = span.getBoundingClientRect();
        const middle = rect.top + rect.height / 2;
        return middle > y && middle < y + height && rect.left < x + width && rect.right > x;
      });
      return covered.map((span) => span.textContent).join(" ");
    }, box);
    expect(text).toMatch(quoted);
  }).toPass();
}
