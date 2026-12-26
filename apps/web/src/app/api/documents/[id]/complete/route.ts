import { documentMimeSchema, matchesType, wrongTypeMessage } from "@nexa/shared";
import { ApiError, loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";
import { enqueueIngest } from "@/lib/queue";
import { enforceLimit, limits } from "@/lib/rate-limit";
import { reportError } from "@/lib/report";
import { getRedis } from "@/lib/services";
import { deleteObject, getUploadedSize, readStart } from "@/lib/storage";

/** Starts processing once the file is in storage. Also how a failed document is retried. */
export function POST(request: Request, route: DocumentRoute) {
  return withWorkspace(request, async (context) => {
    const document = await loadDocument(context, route);
    await enforceLimit(getRedis(), limits.processing, context.workspace.id);
    const size = await getUploadedSize(document.storageKey);
    if (size !== document.sizeBytes)
      throw new ApiError(409, "The upload didn't finish. Please try again.");

    const mime = documentMimeSchema.parse(document.mime);
    if (!matchesType(mime, await readStart(document.storageKey))) {
      await deleteObject(document.storageKey);
      throw new ApiError(415, wrongTypeMessage(mime));
    }

    // Null means it is already being processed or is ready, so there is nothing to start.
    const claimed = await context.data.startIngest(document.id);
    if (claimed) {
      try {
        await enqueueIngest(document.id);
      } catch (error) {
        reportError("Could not queue the document", error);
        const message = "Processing couldn't start. Please try again.";
        await context.data.failDocument(document.id, message);
        throw new ApiError(503, message);
      }
    }
    return Response.json({ ok: true }, { status: 202 });
  });
}
