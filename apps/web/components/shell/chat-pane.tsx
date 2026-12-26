"use client";

import type { Ref } from "react";
import { Conversation, type ConversationProps } from "../chat/conversation";
import { cx } from "../ui/cx";
import { IconButton } from "../ui/icon-button";
import { CloseIcon } from "../ui/icons";

interface ChatPaneProps {
  conversation: ConversationProps;
  open: boolean;
  /** On phones, the document takes the place of the chat. */
  fullPage: boolean;
  onClose: () => void;
  closeButtonRef: Ref<HTMLButtonElement>;
}

/** Docked at 1024 px and up, a slide-over from 768 px, and the whole view on phones. */
export function ChatPane({ conversation, open, fullPage, onClose, closeButtonRef }: ChatPaneProps) {
  return (
    <aside
      id="chat"
      aria-label="Chat"
      onKeyDown={(event) => event.key === "Escape" && open && onClose()}
      className={cx(
        "flex w-full flex-col bg-background lg:w-[clamp(400px,27.78vw,440px)] lg:shrink-0 lg:border-l lg:border-divider",
        "md:max-lg:fixed md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:z-20 md:max-lg:w-[420px] md:max-lg:border-l md:max-lg:border-border",
        fullPage && "max-md:hidden",
        "md:max-lg:duration-[250ms] md:max-lg:ease-out",
        // Visible at once when opening, so it can take focus. Hidden only after sliding out.
        open
          ? "md:max-lg:transition-[translate]"
          : "md:max-lg:invisible md:max-lg:translate-x-full md:max-lg:transition-[translate,visibility]",
      )}
    >
      <div className="flex justify-end p-3 pb-0 max-md:hidden lg:hidden">
        <IconButton
          ref={closeButtonRef}
          label="Close chat"
          icon={<CloseIcon />}
          variant="ghost"
          onClick={onClose}
        />
      </div>

      {/* The key starts a fresh conversation when another document is opened. */}
      <Conversation key={conversation.documentId} {...conversation} />
    </aside>
  );
}
