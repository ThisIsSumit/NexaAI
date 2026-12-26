import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell } from "./app-shell";
import { library } from "./sample-data";
import { initials } from "./top-bar";

describe("AppShell", () => {
  const html = renderToStaticMarkup(
    <AppShell
      user={{ name: "Demo User", email: "demo@example.com" }}
      signOut={() => Promise.resolve()}
      library={library}
      text={"7.2 Either party may end this lease."}
      chat={{ conversationId: null, messages: [] }}
      current={{ id: "d1", name: "Lease_Agreement.pdf", folder: "Lease & housing" }}
    />,
  );

  it("gives every button and link a label or visible text", () => {
    const buttons = [...html.matchAll(/<(?:button|a) ([^>]*)>(.*?)<\/(?:button|a)>/gs)];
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
