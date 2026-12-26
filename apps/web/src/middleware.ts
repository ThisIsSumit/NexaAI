import { NextResponse, type NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { auth } from "@/auth";
import { checkAccess } from "@/lib/access";
import { DEMO_COOKIE } from "@/lib/demo";

function guard(request: NextAuthRequest) {
  const { pathname, search } = request.nextUrl;
  // The cookie only opens the read-only demo, which getWorkspaceContext() enforces.
  const known = Boolean(request.auth?.user) || request.cookies.has(DEMO_COOKIE);
  switch (checkAccess(pathname, known)) {
    case "allow":
      return NextResponse.next();
    case "unauthorized":
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    case "sign-in": {
      const url = new URL("/signin", request.nextUrl);
      url.searchParams.set("callbackUrl", pathname + search);
      return NextResponse.redirect(url);
    }
  }
}

export default async function middleware(request: NextRequest) {
  // Public routes skip the session lookup, so the health route still answers without Postgres.
  if (checkAccess(request.nextUrl.pathname, false) === "allow") return NextResponse.next();
  // With a lazy Auth.js config, auth(handler) gives a promise of the handler, unlike its types say.
  const handler = await Promise.resolve(auth(guard));
  return handler(request, { params: Promise.resolve({}) });
}

export const config = {
  matcher: ["/app/:path*", "/api/:path*"],
  // Sessions live in Postgres, which the Edge runtime cannot reach.
  runtime: "nodejs",
};
