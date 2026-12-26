"use client";

import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";

export function ViewerError() {
  return (
    <div
      role="alert"
      className="mx-auto max-w-[680px] rounded-[14px] border border-failed/35 bg-failed/8 p-5 text-[14px]/[21px]"
    >
      <p>This file couldn&apos;t be opened. Check your connection and try again.</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Opening the document"
      className="mx-auto aspect-[1/1.414] w-full max-w-[680px] rounded-[10px] bg-paper px-14 py-[52px]"
    >
      {["w-2/5", "mt-8 w-full", "mt-4 w-11/12", "mt-4 w-full", "mt-4 w-3/5"].map((size) => (
        <Skeleton key={size} className={`h-3.5 bg-paper-line ${size}`} />
      ))}
    </div>
  );
}
