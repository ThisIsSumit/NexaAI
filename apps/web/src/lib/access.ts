const PUBLIC_API = [/^\/api\/auth\//, /^\/api\/health$/];

export type Access = "allow" | "sign-in" | "unauthorized";

/** Decides what to do with a request. API routes are private unless listed above. */
export function checkAccess(pathname: string, signedIn: boolean): Access {
  if (signedIn) return "allow";
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return PUBLIC_API.some((pattern) => pattern.test(pathname)) ? "allow" : "unauthorized";
  }
  if (pathname === "/app" || pathname.startsWith("/app/")) return "sign-in";
  return "allow";
}
