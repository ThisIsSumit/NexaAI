import { createAuthAdapter } from "@nexa/db";
import { authEnvSchema, parseEnv } from "@nexa/shared";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import { getDb } from "@/lib/services";

declare module "next-auth" {
  interface User {
    /** The operator confirmed that the address is theirs. Signing up does not prove it. */
    verified?: boolean;
  }
}

export const usesHttps = () => Boolean(process.env.AUTH_URL?.startsWith("https:"));

/** The name Auth.js gives it. Password sign-in sets the cookie itself, and Auth.js reads it. */
export const SESSION_COOKIE = () => `${usesHttps() ? "__Secure-" : ""}authjs.session-token`;

export function isGoogleEnabled() {
  return Boolean(parseEnv(authEnvSchema, process.env).AUTH_GOOGLE_ID);
}

// Built on first use rather than on import, so `next build` needs no secrets.
export const { handlers, auth, signIn, signOut } = NextAuth((): NextAuthConfig => {
  const env = parseEnv(authEnvSchema, process.env);
  return {
    adapter: createAuthAdapter(getDb().db),
    secret: env.AUTH_SECRET,
    useSecureCookies: usesHttps(),
    // Redirects are built from AUTH_URL, so a forged Host header cannot change them.
    trustHost: true,
    session: { strategy: "database" },
    pages: { signIn: "/signin", error: "/signin" },
    providers: [
      ...(env.AUTH_GOOGLE_ID
        ? [
            Google({
              clientId: env.AUTH_GOOGLE_ID,
              clientSecret: env.AUTH_GOOGLE_SECRET,
              // Google is used only to sign in, so its tokens are not stored.
              account: () => ({}),
            }),
          ]
        : []),
    ],
    callbacks: {
      // /api/auth/session returns this to the browser. It must not include the session token.
      session: ({ session, user }) => ({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          verified: Boolean(user.emailVerified),
        },
        expires: session.expires,
      }),
    },
  };
});
