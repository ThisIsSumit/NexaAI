"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationProps } from "../chat/conversation";
import { ChatPane } from "./chat-pane";
import { DocumentPane } from "./document-pane";
import { Sidebar, type LibraryFolder } from "./sidebar";
import { TopBar, type CurrentDocument, type ShellUser } from "./top-bar";

interface AppShellProps {
  user: ShellUser;
  signOut: () => Promise<void>;
  library: LibraryFolder[];
  current: CurrentDocument;
  chat: Pick<ConversationProps, "conversationId" | "messages">;
}

export function AppShell({ user, signOut, library, current, chat }: AppShellProps) {
  // Only matters from 768 to 1023 px, where the chat slides over the document.
  const [chatOpen, setChatOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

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
          onOpenChat={() => setChatOpen(true)}
          chatButtonRef={openButton}
        />
      </div>
      <div className="flex min-h-0 flex-1">
        <Sidebar library={library} currentId={current.id} inert={chatOpen} />
        <DocumentPane inert={chatOpen} />
        {chatOpen && (
          <div
            aria-hidden="true"
            onClick={closeChat}
            className="fixed inset-0 z-10 bg-black/50 max-md:hidden lg:hidden"
          />
        )}
        <ChatPane
          conversation={{ documentId: current.id, documentName: current.name, ...chat }}
          open={chatOpen}
          onClose={closeChat}
          closeButtonRef={closeButton}
        />
      </div>
    </div>
  );
}
