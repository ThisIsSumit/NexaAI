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
    EMAIL_SERVER: z.url({ protocol: /^smtps?$/ }),
    EMAIL_FROM: z.string().min(3),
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

export const signInEmailSchema = z.object({ email: z.string().trim().pipe(z.email().max(254)) });

/** Only paths inside the app are allowed, so a link cannot send someone to another site. */
export const callbackUrlSchema = z
  .string()
  .regex(/^\/app(?:[/?][^\\]*)?$/)
  .catch("/app");
