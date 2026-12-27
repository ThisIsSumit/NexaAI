import { redirect } from "next/navigation";
import { UploadScreen } from "@/components/upload/upload-screen";
import { toUploadItems } from "@/lib/documents";
import { signOutAction } from "@/lib/sign-out";
import { getWorkspaceContext, shellUser } from "@/lib/workspace";

export default async function UploadPage() {
  const context = await getWorkspaceContext();
  // The demo's "Add documents" links lead here too.
  if (!context || context.demo) redirect("/signin?callbackUrl=/app/upload");
  return (
    <UploadScreen
      initial={toUploadItems(await context.data.listDocuments())}
      user={shellUser(context)}
      signOut={signOutAction}
    />
  );
}
