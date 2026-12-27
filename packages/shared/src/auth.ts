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

/** For signing in. The length rules are left out, because they only matter for new passwords. */
export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200, "That password is too long."),
});

/** For new passwords. */
export const credentialsSchema = z.object({
  email,
  password: z
    .string()
    .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters for the password.`)
    .max(200, "Use at most 200 characters for the password."),
});

export const signUpSchema = credentialsSchema.refine(
  // Reserved for accounts that nobody signs in to, such as the owner of the public demo.
  (input) => !input.email.endsWith(".invalid"),
  { path: ["email"], error: "Enter a valid email address." },
);

/** Only paths inside the app are allowed, so a link cannot send someone to another site. */
export const callbackUrlSchema = z
  .string()
  .regex(/^\/app(?:[/?][^\\]*)?$/)
  .catch("/app");
