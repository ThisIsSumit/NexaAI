import { describe, expect, it } from "vitest";
import { checkAccess } from "./access";

describe("checkAccess", () => {
  it.each([
    ["/app", "sign-in"],
    ["/app/documents/1", "sign-in"],
    ["/api/documents", "unauthorized"],
    ["/api/a-route-added-later", "unauthorized"],
    ["/api/healthz", "unauthorized"],
    ["/api/health/details", "unauthorized"],
    ["/api/authors", "unauthorized"],
    ["/api/health", "allow"],
    ["/api/auth/session", "allow"],
    ["/", "allow"],
    ["/signin", "allow"],
  ])("signed out: %s is %s", (path, access) => {
    expect(checkAccess(path, false)).toBe(access);
  });

  it("lets signed-in users through", () => {
    expect(checkAccess("/app", true)).toBe("allow");
    expect(checkAccess("/api/documents", true)).toBe("allow");
  });
});
