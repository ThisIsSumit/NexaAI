"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationProps } from "../chat/conversation";
import { isPhone, usePhone } from "../ui/use-phone";
import type { Passage } from "../viewer/passage";
import { SourceSheet } from "../viewer/source-sheet";
import { ChatPane } from "./chat-pane";
import { DocumentFinder } from "./document-finder";
import { DocumentPane } from "./document-pane";
import type { ShellUser } from "./account-menu";
import { PhoneHeader } from "./phone-header";
import { Sidebar } from "./sidebar";
import { TopBar, type CurrentDocument } from "./top-bar";
import { useLiveLibrary, type LibraryFolder } from "./use-live-library";

interface AppShellProps {
  user: ShellUser;
  signOut: () => Promise<void>;
  library: LibraryFolder[];
  current: CurrentDocument;
  /** The text to show, or null when the document is a PDF. */
  text: string | null;
  chat: Pick<ConversationProps, "conversationId" | "messages">;
}

/** On phones, this in the address shows the document instead of the chat. */
const FULL_PAGE = "document";

export function AppShell({ user, signOut, library, current, text, chat }: AppShellProps) {
  // Only matters from 768 to 1023 px, where the chat slides over the document.
  const [chatOpen, setChatOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const folders = useLiveLibrary(library);
  const [finding, setFinding] = useState(false);
  const stopFinding = useCallback(() => setFinding(false), []);

  const [passage, setPassage] = useState<Passage | null>(null);

  const phone = usePhone();
  const [sheetOpen, setSheetOpen] = useState(false);
  // Part of the address, so the phone's own back gesture returns to the chat.
  const fullPage = useSearchParams()?.get("view") === FULL_PAGE;
  const cameFromChat = useRef(false);

  function openFullPage() {
    cameFromChat.current = true;
    window.history.pushState(null, "", `?view=${FULL_PAGE}`);
  }

  function closeFullPage() {
    if (cameFromChat.current) window.history.back();
    else window.history.replaceState(null, "", window.location.pathname);
    cameFromChat.current = false;
  }

  useEffect(() => {
    // While the chat covers the document, Escape closes the chat instead.
    if (!passage || chatOpen) return;
    const clear = (event: KeyboardEvent) => event.key === "Escape" && setPassage(null);
    window.addEventListener("keydown", clear);
    return () => window.removeEventListener("keydown", clear);
  }, [passage, chatOpen]);

  useEffect(() => {
    const find = (event: KeyboardEvent) => {
      const shortcut = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;
      // Phones have the library page instead.
      if (!shortcut || event.key.toLowerCase() !== "k" || isPhone()) return;
      event.preventDefault();
      setFinding(true);
    };
    window.addEventListener("keydown", find);
    return () => window.removeEventListener("keydown", find);
  }, []);

  const closeChat = useCallback(() => setChatOpen(false), []);

  useEffect(() => {
    if (!chatOpen) return;
    const opener = openButton.current;
    closeButton.current?.focus();
    // Resizing out of the slide-over range must not leave the rest of the app inert.
    const slideOver = window.matchMedia("(min-width: 48rem) and (max-width: 63.99rem)");
    const reset = () => setChatOpen(false);
    slideOver.addEventListener("change", reset);
    return () => {
      slideOver.removeEventListener("change", reset);
      // Runs after the top bar stops being inert, so it can take focus again.
      opener?.focus();
    };
  }, [chatOpen]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div inert={chatOpen}>
        <TopBar
          current={current}
          user={user}
          signOut={signOut}
          onFind={() => setFinding(true)}
          onOpenChat={() => setChatOpen(true)}
          chatButtonRef={openButton}
        />
        <PhoneHeader current={current} onBack={fullPage ? closeFullPage : undefined} />
      </div>
      <div className="flex min-h-0 flex-1">
        <Sidebar folders={folders} currentId={current.id} inert={chatOpen} />
        <DocumentPane
          key={current.id}
          id={current.id}
          name={current.name}
          text={text}
          passage={passage}
          inert={chatOpen}
          phone={phone}
          fullPage={fullPage}
        />
        {chatOpen && (
          <div
            aria-hidden="true"
            onClick={closeChat}
            className="fixed inset-0 z-10 bg-black/50 max-md:hidden lg:hidden"
          />
        )}
        <ChatPane
          conversation={{
            documentId: current.id,
            documentName: current.name,
            ...chat,
            activeId: passage?.id ?? null,
            onCite: (id, citation) => {
              setPassage((old) => ({ id, citation, jump: (old?.jump ?? 0) + 1 }));
              // The slide-over would hide the passage.
              setChatOpen(false);
              setSheetOpen(isPhone());
            },
          }}
          fullPage={fullPage}
          open={chatOpen}
          onClose={closeChat}
          closeButtonRef={closeButton}
        />
      </div>
      {finding && <DocumentFinder library={folders} onClose={stopFinding} />}
      {phone && sheetOpen && passage && (
        <SourceSheet
          key={passage.jump}
          documentName={current.name}
          citation={passage.citation}
          onClose={() => setSheetOpen(false)}
          onOpenPage={openFullPage}
        />
      )}
    </div>
  );
}
