import type { UploadTarget } from "@nexa/shared";
import { ApiError, loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";
import { createUploadUrl } from "@/lib/storage";

/** A fresh URL, for retrying an upload that did not finish. */
export function POST(request: Request, route: DocumentRoute) {
  return withWorkspace(request, async (context) => {
    const document = await loadDocument(context, route);
    if (document.status !== "uploaded")
      throw new ApiError(409, "This file has already been uploaded.");
    const target: UploadTarget = { id: document.id, uploadUrl: await createUploadUrl(document) };
    return Response.json(target);
  });
}
