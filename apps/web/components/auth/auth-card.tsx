import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-alt p-8">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}
