import { randomUUID } from "node:crypto";
import { createDocumentSchema, documentMimeFor, type UploadTarget } from "@nexa/shared";
import { readJson, withWorkspace } from "@/lib/api";
import { enforceLimit, limits } from "@/lib/rate-limit";
import { getRedis } from "@/lib/services";
import { createUploadUrl } from "@/lib/storage";

/** Creates the document and returns a URL that the browser uploads the file to directly. */
export function POST(request: Request) {
  return withWorkspace(request, async ({ workspace, data }) => {
    const { name, sizeBytes } = createDocumentSchema.parse(await readJson(request));
    await enforceLimit(getRedis(), limits.uploads, workspace.id);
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
