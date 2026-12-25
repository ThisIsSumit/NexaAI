import { redirect } from "next/navigation";
import { UploadScreen } from "@/components/upload/upload-screen";
import { toUploadItems } from "@/lib/documents";
import { getWorkspaceContext } from "@/lib/workspace";

/** Opens the newest document, or the upload screen when nothing is ready yet. */
export default async function WorkspacePage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin");

  const documents = await context.data.listDocuments();
  const newest = documents
    .filter(({ status }) => status === "ready")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (newest) redirect(`/app/documents/${newest.id}`);
  return <UploadScreen initial={toUploadItems(documents)} />;
}
