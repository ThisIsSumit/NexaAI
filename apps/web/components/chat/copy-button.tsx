"use client";

import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { cx } from "../ui/cx";
import { CheckIcon, CopyIcon } from "../ui/icons";

const COPIED_MS = 1_500;

export function CopyButton({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [result]);

  const copied = result === "copied";
  const icon = "absolute inset-0 transition-[opacity,scale,rotate] duration-200";
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => setResult("copied"),
          () => setResult("failed"),
        );
      }}
    >
      <span className="relative size-3.5">
        <CopyIcon
          width={14}
          height={14}
          className={cx(icon, copied && "scale-50 -rotate-45 opacity-0")}
        />
        <CheckIcon
          width={14}
          height={14}
          className={cx(icon, "text-ready", !copied && "scale-50 rotate-45 opacity-0")}
        />
      </span>
      <span aria-live="polite">
        {copied ? "Copied" : result === "failed" ? "Couldn't copy" : "Copy"}
      </span>
    </Button>
  );
}
