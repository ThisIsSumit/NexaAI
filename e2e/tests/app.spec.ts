import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { ADMIN } from "../env";
import { askAndOpenCitation, newEmail, signIn } from "./helpers";

const lease = fileURLToPath(new URL("../../evals/fixtures/Lease_Agreement.pdf", import.meta.url));
const question = "How many days of written notice end this lease for either party?";
const quoted = /Either party may end this lease with sixty/;

test("sign in, upload, ask, and open the cited passage", async ({ page }) => {
  await signIn(page, newEmail("reader"));
  await expect(page.getByRole("heading", { name: "Drop a PDF to begin" })).toBeVisible();

  await page.locator("input[type=file]").setInputFiles(lease);
  const card = page.getByRole("listitem").filter({ hasText: "Lease_Agreement.pdf" }).first();
  await expect(card.getByText(/Ready · 12 pages/)).toBeVisible({ timeout: 45_000 });
  await card.getByRole("link", { name: "Open Lease_Agreement.pdf" }).click();

  await askAndOpenCitation(page, question, quoted);

  // The conversation is still there after a reload.
  await page.reload();
  await expect(page.getByRole("log")).toContainText(quoted);
});

test("the public demo answers with citations, and cannot be changed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Try the workspace/ }).click();
  await expect(page).toHaveURL(/\/app\/documents\//);
  await askAndOpenCitation(page, question, quoted);

  const attempt = await page.request.post("/api/documents", {
    data: { name: "A.pdf", sizeBytes: 10 },
  });
  expect(attempt.status()).toBe(403);
  // Visitors share the workspace, so nobody's questions are kept.
  await page.reload();
  await expect(page.getByRole("textbox", { name: /ask/i })).toBeVisible();
  await expect(page.getByText(question)).toHaveCount(0);

  await page.getByRole("link", { name: "Add documents" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Nexa" })).toBeVisible();
});

test("a file that is not a PDF is refused, and a failed job can be retried", async ({
  page,
  browser,
}) => {
  await signIn(page, newEmail("uploader"));
  const upload = (name: string, content: string) =>
    page
      .locator("input[type=file]")
      .setInputFiles({ name, mimeType: "application/pdf", buffer: Buffer.from(content) });
  await upload("program.pdf", "MZ this is a program");
  await expect(page.getByText(/This file isn't a PDF/)).toBeVisible();
  await upload("broken.pdf", "%PDF-1.4 and nothing else");
  await expect(page.getByText(/This PDF is damaged/)).toBeVisible();

  // Only people in ADMIN_EMAILS can open the page.
  expect((await page.goto("/app/admin/jobs"))!.status()).toBe(404);

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, ADMIN, "/app/admin/jobs");
  await admin.goto("/app/admin/jobs");
  const job = admin.getByRole("listitem").filter({ hasText: "This PDF is damaged" }).first();
  await expect(job).toContainText(/\d attempts?/);
  const failedAt = await job.innerText();
  await job.getByRole("button", { name: /Retry/ }).click();
  // The file is still broken, so it runs again and comes back.
  await expect(async () => {
    await admin.reload();
    await expect(job).toBeVisible({ timeout: 1_000 });
  }).toPass();
  expect(failedAt).toContain("damaged");
});
