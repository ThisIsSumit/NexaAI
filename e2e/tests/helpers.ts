import { expect, type Page } from "@playwright/test";
import { z } from "zod";
import { mailURL } from "../env";

const searchSchema = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const messageSchema = z.object({ Text: z.string() });

export const newEmail = (name: string) => `${name}-${Date.now()}@e2e.test`;

/** The sign-in link from the newest email to this address. */
async function readLink(email: string) {
  const query = new URLSearchParams({ query: `to:"${email}"` });
  let link: string | undefined;
  await expect(async () => {
    const found = await fetch(`${mailURL}/api/v1/search?${query}`);
    const [message] = searchSchema.parse(await found.json()).messages;
    expect(message, "no email yet").toBeDefined();
    const response = await fetch(`${mailURL}/api/v1/message/${message!.ID}`);
    link = /https?:\/\/\S+/.exec(messageSchema.parse(await response.json()).Text)?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 15_000 });
  return link!;
}

export async function signIn(page: Page, email: string, callbackUrl = "/app") {
  await page.goto(`/signin?callbackUrl=${callbackUrl}`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page).toHaveURL(/check-email/);
  await page.goto(await readLink(email));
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
