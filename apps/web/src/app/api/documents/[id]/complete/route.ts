import { ApiError, loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";
import { enqueueIngest } from "@/lib/queue";
import { getUploadedSize } from "@/lib/storage";

/** Starts processing once the file is in storage. Also how a failed document is retried. */
export function POST(_request: Request, route: DocumentRoute) {
  return withWorkspace(async (context) => {
    const document = await loadDocument(context, route);
    const size = await getUploadedSize(document.storageKey);
    if (size !== document.sizeBytes)
      throw new ApiError(409, "The upload didn't finish. Please try again.");

    // Null means it is already being processed or is ready, so there is nothing to start.
    const claimed = await context.data.startIngest(document.id);
    if (claimed) {
      try {
        await enqueueIngest(document.id);
      } catch (error) {
        console.error("Could not queue the document:", error);
        const message = "Processing couldn't start. Please try again.";
        await context.data.failDocument(document.id, message);
        throw new ApiError(503, message);
      }
    }
    return Response.json({ ok: true }, { status: 202 });
  });
}
