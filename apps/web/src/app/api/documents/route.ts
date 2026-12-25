import { randomUUID } from "node:crypto";
import { createDocumentSchema, documentMimeFor, type UploadTarget } from "@nexa/shared";
import { ApiError, withWorkspace } from "@/lib/api";
import { createUploadUrl } from "@/lib/storage";

/** Creates the document and returns a URL that the browser uploads the file to directly. */
export function POST(request: Request) {
  return withWorkspace(async ({ workspace, data }) => {
    const body: unknown = await request.json().catch(() => {
      throw new ApiError(400, "Invalid request");
    });
    const { name, sizeBytes } = createDocumentSchema.parse(body);
    const folder = await data.getUploadFolder();
    const document = await data.createDocument({
      folderId: folder.id,
      name,
      mime: documentMimeFor(name)!,
      sizeBytes,
      storageKey: `${workspace.id}/${randomUUID()}`,
    });
    const target: UploadTarget = { id: document.id, uploadUrl: await createUploadUrl(document) };
    return Response.json(target, { status: 201 });
  });
}
