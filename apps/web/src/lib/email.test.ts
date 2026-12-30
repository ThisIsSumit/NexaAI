import { afterEach, expect, it, vi } from "vitest";
import { sendEmail } from "./email";

const email = { to: "me@a.test", subject: "Hi", text: "Hello", html: "<p>Hello</p>" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function setUp(response: Response) {
  vi.stubEnv("BREVO_API_KEY", "key");
  vi.stubEnv("BREVO_API_URL", "");
  vi.stubEnv("EMAIL_FROM", "Nexa <hello@nexa.test>");
  const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(response),
  );
  vi.stubGlobal("fetch", request);
  return request;
}

it("sends through Brevo", async () => {
  const request = setUp(Response.json({ messageId: "1" }, { status: 201 }));
  await sendEmail(email);
  const [url, init] = request.mock.calls[0]!;
  expect(url).toBe("https://api.brevo.com/v3/smtp/email");
  expect(init.headers).toMatchObject({ "api-key": "key" });
  expect(JSON.parse(init.body as string)).toEqual({
    sender: { name: "Nexa", email: "hello@nexa.test" },
    to: [{ email: "me@a.test" }],
    subject: "Hi",
    textContent: "Hello",
    htmlContent: "<p>Hello</p>",
  });
});

it("fails with Brevo's reason when it refuses", async () => {
  setUp(Response.json({ message: "unrecognised IP address" }, { status: 401 }));
  await expect(sendEmail(email)).rejects.toThrow(/401.*unrecognised IP address/);
});

it("needs a key in production", async () => {
  vi.stubEnv("BREVO_API_KEY", "");
  vi.stubEnv("NODE_ENV", "production");
  await expect(sendEmail(email)).rejects.toThrow("BREVO_API_KEY");
});
