import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { ADMIN } from "../env";
import { askAndOpenCitation, emailedCode, newEmail, signIn, signUp } from "./helpers";

const lease = fileURLToPath(new URL("../../evals/fixtures/Lease_Agreement.pdf", import.meta.url));
const question = "How many days of written notice end this lease for either party?";
const quoted = /Either party may end this lease with sixty/;

test("auth navigation connects landing, sign-up, sign-in, and sign-out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Nexa" })).toBeVisible();

  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/signup\?callbackUrl=%2Fapp$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Fapp$/);

  await signUp(page, newEmail("navigation"));
  await page.getByRole("button", { name: /Account:/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByRole("heading", { name: "Sign in to Nexa" })).toBeVisible();
});

test("a forgotten password can be replaced with an emailed code", async ({ page, browser }) => {
  const email = newEmail("forgetful");
  await signUp(page, email);

  const other = await (await browser.newContext()).newPage();
  await other.goto("/signin");
  await other.getByRole("link", { name: "Forgot password?" }).click();
  await other.getByLabel("Email").fill(email);
  await other.getByRole("button", { name: "Email me a code" }).click();
  await expect(other.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await other.getByLabel("6-digit code").fill("12");
  await other.getByLabel("New password").fill("a different password");
  await other.getByRole("button", { name: "Save new password" }).click();
  await expect(other.getByText("Enter the 6-digit code from the email.")).toBeVisible();
  await other.getByLabel("6-digit code").fill(await emailedCode(email));
  await other.getByLabel("New password").fill("a different password");
  await other.getByRole("button", { name: "Save new password" }).click();
  await expect(other).toHaveURL(/\/app/);

  // The first device was signed out, and the old password no longer works.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/signin/);
  await signIn(page, email);
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
});

test("sign up, upload, ask, and open the cited passage", async ({ page, browser }) => {
  const email = newEmail("reader");
  await signUp(page, email);
  await expect(page.getByRole("heading", { name: "Drop a PDF to begin" })).toBeVisible();

  await page.locator("input[type=file]").setInputFiles(lease);
  const card = page.getByRole("listitem").filter({ hasText: "Lease_Agreement.pdf" }).first();
  await expect(card.getByText(/Ready · 12 pages/)).toBeVisible({ timeout: 45_000 });
  await card.getByRole("link", { name: "Open Lease_Agreement.pdf" }).click();

  await askAndOpenCitation(page, question, quoted);

  // The conversation is still there after a reload.
  await page.reload();
  await expect(page.getByRole("log")).toContainText(quoted);

  // Signing in on another device shows the same document.
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email);
  await expect(other).toHaveURL(/\/app\/documents\//);
});

test("the public demo answers with citations, and cannot be changed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Try the workspace/ }).click();
  await expect(page).toHaveURL(/\/app\/documents\//);
  await askAndOpenCitation(page, question, quoted);

  // The finder in the top bar jumps to the other document.
  await page.keyboard.press("Control+k");
  const finder = page.getByRole("dialog", { name: "Find a document" });
  await finder.getByRole("combobox").fill("no such file");
  await expect(finder.getByText("No document has that name.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(finder).toBeHidden();
  await page.getByRole("button", { name: /Find a document/ }).click();
  await finder.getByRole("combobox").fill("battery study");
  await expect(finder.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(finder).toBeHidden();
  await expect(page.getByRole("listitem").and(page.locator("[aria-current=page]"))).toHaveText(
    "Battery_Storage_Study.pdf",
  );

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
  await signUp(page, newEmail("uploader"));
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
