import { redirect } from "next/navigation";
import { UploadScreen } from "@/components/upload/upload-screen";
import { toUploadItems } from "@/lib/documents";
import { getWorkspaceContext } from "@/lib/workspace";

export default async function UploadPage() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin?callbackUrl=/app/upload");
  return <UploadScreen initial={toUploadItems(await context.data.listDocuments())} />;
}
