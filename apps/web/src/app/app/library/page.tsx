import { redirect } from "next/navigation";
import { LibraryScreen } from "@/components/shell/library-screen";
import { loadLibrary } from "@/lib/documents";
import { signOutAction } from "@/lib/sign-out";
import { getWorkspaceContext, shellUser } from "@/lib/workspace";

export default async function LibraryPage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin?callbackUrl=/app/library");
  const library = await loadLibrary(context.data);
  if (library.every(({ documents }) => documents.length === 0)) redirect("/app/upload");
  return <LibraryScreen user={shellUser(context.user)} signOut={signOutAction} library={library} />;
}
