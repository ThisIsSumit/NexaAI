"use client";

import { ErrorReporting } from "@/components/error-reporting";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <ErrorReporting error={error} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-muted">Your documents are safe. Please try again.</p>
        <Button variant="outline" onClick={reset} className="mt-6">
          Try again
        </Button>
      </div>
    </main>
  );
}
