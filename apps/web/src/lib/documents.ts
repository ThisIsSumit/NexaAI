import type { LibraryFolder } from "@/components/shell/use-live-library";
import type { UploadItem } from "@/components/upload/use-uploads";
import type { WorkspaceData } from "@nexa/db";

type DocumentRow = Awaited<ReturnType<WorkspaceData["listDocuments"]>>[number];

/** Cards to show when the upload screen loads: everything still processing, or failed. */
export function toUploadItems(documents: DocumentRow[]): UploadItem[] {
  return documents
    .filter(({ status }) => status !== "ready" && status !== "uploaded")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map(({ id, name, sizeBytes, status, error, pageCount }) => ({
      key: id,
      id,
      name,
      sizeBytes,
      status,
      error,
      pageCount,
      sent: 1,
      retry: status === "failed" ? "processing" : undefined,
    }));
}

/** Groups documents under their folders. Leaves out uploads that never finished. */
export async function loadLibrary(data: WorkspaceData): Promise<LibraryFolder[]> {
  const [folders, documents] = await Promise.all([data.listFolders(), data.listDocuments()]);
  return folders.map((folder) => ({
    id: folder.id,
    name: folder.name,
    documents: documents
      .filter(({ folderId, status }) => folderId === folder.id && status !== "uploaded")
      .map(({ id, name, status, pageCount }) => ({ id, name, status, pageCount })),
  }));
}
