import { S3ServiceException } from "@aws-sdk/client-s3";
import { documentTypes } from "@nexa/shared";
import { ApiError, loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";
import { readObject } from "@/lib/storage";

/**
 * Sends a PDF to the viewer. It goes through the app instead of a presigned URL, so access is
 * checked on every request and the link never expires while a long document is open.
 */
export function GET(request: Request, route: DocumentRoute) {
  return withWorkspace(request, async (context) => {
    const { mime, storageKey } = await loadDocument(context, route);
    // Other formats are shown as text. Serving them from this address could run their scripts.
    if (mime !== documentTypes.pdf) throw new ApiError(404, "Only PDFs can be opened as a file.");
    const range = request.headers.get("range");
    if (range !== null && !/^bytes=(\d+-\d*|-\d+)$/.test(range))
      throw new ApiError(416, "Invalid range");

    const file = await readObject(storageKey, range ?? undefined, request.signal).catch(
      (error: unknown) => {
        if (!(error instanceof S3ServiceException)) throw error;
        if (error.name === "NoSuchKey") throw new ApiError(404, "This file is missing.");
        if (error.name === "InvalidRange") throw new ApiError(416, "Invalid range");
        throw error;
      },
    );
    const headers = new Headers({
      "Content-Type": documentTypes.pdf,
      "Content-Length": String(file.ContentLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    });
    if (file.ContentRange) headers.set("Content-Range", file.ContentRange);
    return new Response(file.Body!.transformToWebStream(), {
      status: file.ContentRange ? 206 : 200,
      headers,
    });
  });
}
