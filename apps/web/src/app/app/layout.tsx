import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ErrorReporting } from "@/components/error-reporting";

export const metadata: Metadata = { title: "Workspace · Nexa" };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ErrorReporting />
      {children}
    </>
  );
}
