import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell } from "./app-shell";
import { initials } from "./top-bar";

describe("AppShell", () => {
  const html = renderToStaticMarkup(
    <AppShell
      user={{ name: "Demo User", email: "demo@example.com" }}
      signOut={() => Promise.resolve()}
    />,
  );

  it("gives every button a label or visible text", () => {
    const buttons = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)];
    expect(buttons.length).toBeGreaterThan(10);
    for (const [markup, attributes = "", content = ""] of buttons) {
      const label = /aria-label="[^"]+"/.test(attributes);
      const text = content.replace(/<[^>]*>/g, "").trim();
      expect(label || text, markup).toBeTruthy();
    }
  });
});

describe("initials", () => {
  it.each([
    ["Demo User", "DU"],
    ["sam.lee@example.com", "SL"],
    ["Ada", "A"],
  ])("%s becomes %s", (name, expected) => expect(initials(name)).toBe(expected));
});
