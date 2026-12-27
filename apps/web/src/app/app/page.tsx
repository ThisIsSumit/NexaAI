import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { UploadScreen } from "@/components/upload/upload-screen";
import { toUploadItems } from "@/lib/documents";
import { signOutAction } from "@/lib/sign-out";
import { getWorkspaceContext, shellUser } from "@/lib/workspace";

/** Opens the library on phones and the newest document elsewhere, or the upload screen when nothing is ready yet. */
export default async function WorkspacePage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin");

  const documents = await context.data.listDocuments();
  const newest = documents
    .filter(({ status }) => status === "ready")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (newest && /\bMobi/.test((await headers()).get("user-agent") ?? "")) redirect("/app/library");
  if (newest) redirect(`/app/documents/${newest.id}`);
  return (
    <UploadScreen
      initial={toUploadItems(documents)}
      user={shellUser(context)}
      signOut={signOutAction}
    />
  );
}
