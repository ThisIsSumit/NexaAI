import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell } from "./app-shell";
import { DocumentStatusLine } from "./document-status";
import { library } from "./sample-data";
import { initials } from "./account-menu";

describe("AppShell", () => {
  const html = renderToStaticMarkup(
    <AppShell
      user={{ name: "Demo User", email: "demo@example.com" }}
      signOut={() => Promise.resolve()}
      library={library}
      text={"7.2 Either party may end this lease."}
      chat={{ conversationId: null, messages: [] }}
      current={{ id: "d1", name: "Lease_Agreement.pdf", folder: "Lease & housing", pageCount: 12 }}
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

it("says what state a document is in, and how many pages it has", () => {
  const render = (props: ComponentProps<typeof DocumentStatusLine>) =>
    renderToStaticMarkup(<DocumentStatusLine {...props} />).replace(/<[^>]*>/g, "");
  expect(render({ status: "ready", pageCount: 12 })).toBe("Ready · 12 pages");
  expect(render({ status: "ready", pageCount: 1 })).toBe("Ready · 1 page");
  expect(render({ status: "ready", pageCount: null })).toBe("Ready");
  expect(render({ status: "embedding", pageCount: null })).toBe("Chunking…");
});

describe("initials", () => {
  it.each([
    ["Demo User", "DU"],
    ["sam.lee@example.com", "SL"],
    ["Ada", "A"],
  ])("%s becomes %s", (name, expected) => expect(initials(name)).toBe(expected));
});
