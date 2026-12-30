import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);

export const authEnvSchema = z
  .object({
    AUTH_SECRET: z.string().min(32),
    AUTH_URL: z.url({ protocol: /^https?$/ }),
    AUTH_GOOGLE_ID: optional,
    AUTH_GOOGLE_SECRET: optional,
  })
  .refine((env) => Boolean(env.AUTH_GOOGLE_ID) === Boolean(env.AUTH_GOOGLE_SECRET), {
    path: ["AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET"],
  });

/** Brevo sends the codes. The key is optional, so development works without an account. */
export const emailEnvSchema = z
  .object({
    BREVO_API_KEY: optional,
    BREVO_API_URL: optional.pipe(z.url().default("https://api.brevo.com/v3")),
    /** `Nexa <hello@example.com>`, or only the address. */
    EMAIL_FROM: optional.transform((value) => {
      const [, name, address] = /^(?:(.*?)\s*<)?([^<>\s]+@[^<>\s]+?)>?$/.exec(value ?? "") ?? [];
      return address ? { name: name || "Nexa", email: address } : undefined;
    }),
  })
  .refine((env) => !env.BREVO_API_KEY || env.EMAIL_FROM, { path: ["EMAIL_FROM"] });

/** The people who may open the failed-jobs page, separated by commas. Nobody when it is blank. */
export const adminEnvSchema = z.object({
  ADMIN_EMAILS: z
    .string()
    .default("")
    .transform((list) =>
      list
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
});

const MIN_PASSWORD = 8;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254, "Enter a valid email address."));

// Reserved for accounts that nobody signs in to, such as the owner of the public demo.
const isReserved = (address: string) => address.endsWith(".invalid");

/** For asking for a new password. */
export const forgotSchema = z.object({
  email: email.refine((address) => !isReserved(address), "Enter a valid email address."),
});

/** People paste codes with spaces. */
export const codeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code from the email."));

/** For signing in. The length rules are left out, because they only matter for new passwords. */
export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200, "That password is too long."),
});

export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters for the password.`)
  .max(200, "Use at most 200 characters for the password.");

export const credentialsSchema = z.object({ email, password: newPasswordSchema });

export const signUpSchema = credentialsSchema.refine((input) => !isReserved(input.email), {
  path: ["email"],
  error: "Enter a valid email address.",
});

/** Only paths inside the app are allowed, so a link cannot send someone to another site. */
export const callbackUrlSchema = z
  .string()
  .regex(/^\/app(?:[/?][^\\]*)?$/)
  .catch("/app");
