"use client";

import { documentTypes } from "@nexa/shared";
import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { Logo } from "../logo";
import { AccountMenu, type ShellUser } from "../shell/account-menu";
import { Button } from "../ui/button";
import { cx } from "../ui/cx";
import { UploadCard } from "./upload-card";
import { useUploads, type UploadItem } from "./use-uploads";

/** Phones choose files by type, and computers by the ending of the name. */
const ACCEPT = [".pdf", ".docx", ".txt", ".md", ...Object.values(documentTypes)].join(",");

function PageIllustration() {
  return (
    <div aria-hidden="true" className="animate-float">
      <div className="mx-auto h-[104px] w-[84px] -rotate-2 rounded-[10px] bg-paper px-3.5 pt-4 shadow-[0_18px_40px_rgb(0_0_0/0.4)]">
        <div className="h-1.5 rounded-full bg-paper-line" />
        <div className="mt-2 h-1.5 rounded-full bg-paper-line" />
        <div className="mt-2 h-1.5 w-[34px] rounded-full bg-paper-line" />
        <div className="mx-auto mt-[13px] h-[17px] w-10 rounded bg-accent" />
      </div>
    </div>
  );
}

interface UploadScreenProps {
  initial: UploadItem[];
  user: ShellUser;
  signOut: () => Promise<void>;
}

export function UploadScreen({ initial, user, signOut }: UploadScreenProps) {
  const { items, add, retry, dismiss } = useUploads(initial);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // A file dropped beside the zone would otherwise replace the app with that file.
    const ignore = (event: Event) => event.preventDefault();
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);

  function onDragLeave(event: DragEvent<HTMLElement>) {
    // Moving onto the text or button inside the zone also fires this.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    add(event.dataTransfer.files);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-[61px] shrink-0 items-center justify-between border-b border-divider px-[18px]">
        <div className="flex items-center gap-6">
          <Link href="/app" aria-label="Nexa home" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <p className="text-[14px] tracking-[0.01em] text-faint">New workspace</p>
        </div>
        <AccountMenu user={user} signOut={signOut} />
      </header>

      <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-center px-5 py-10 max-md:px-4 max-md:py-6">
        <section
          aria-label="Upload documents"
          onDragEnter={() => setDragging(true)}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cx(
            "rounded-[22px] border-2 border-dashed px-6 py-[54px] text-center transition-colors duration-150 max-md:px-4 max-md:py-9",
            dragging ? "border-accent bg-accent/5" : "border-raised",
          )}
        >
          <PageIllustration />
          <h1 className="mt-7 text-[30px]/9 font-bold tracking-[-0.02em]">
            <span className="max-md:hidden">Drop a PDF to begin</span>
            <span className="md:hidden">Add a PDF to begin</span>
          </h1>
          <p className="mx-auto mt-2.5 max-w-[540px] text-[16px]/[25.6px] tracking-[0.01em] text-muted">
            Contracts, papers, notes. Up to 50 MB each. Nexa reads them in the background.
          </p>
          <Button className="mt-[26px]" onClick={() => input.current?.click()}>
            Choose a file
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={ACCEPT}
            onChange={(event) => {
              add(event.target.files ?? []);
              // Lets the same file be picked again.
              event.target.value = "";
            }}
          />
          <p className="mt-3.5 font-mono text-[12px]/5 text-faint">PDF · DOCX · TXT · MD</p>
        </section>

        {items.length > 0 && (
          <ul aria-label="Uploads" className="mt-[22px] flex flex-col gap-3">
            {items.map((item) => (
              <UploadCard
                key={item.key}
                item={item}
                onRetry={() => void retry(item)}
                onDismiss={() => dismiss(item.key)}
              />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
