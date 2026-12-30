import { emailEnvSchema, parseEnv } from "@nexa/shared";

interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends through Brevo. Without a key, development prints the email in the terminal instead. */
export async function sendEmail({ to, subject, text, html }: Email) {
  const env = parseEnv(emailEnvSchema, process.env);
  if (!env.BREVO_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("BREVO_API_KEY is not set");
    console.log(`\nEmail to ${to} (not sent, because BREVO_API_KEY is not set)\n${text}\n`);
    return;
  }
  const response = await fetch(`${env.BREVO_API_URL}/smtp/email`, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: env.EMAIL_FROM,
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  // Brevo's reason names the setting to fix. It belongs in the log, not on the page.
  if (!response.ok)
    throw new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 500)}`);
}
