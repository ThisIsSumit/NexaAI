import { documentEventSchema, isFinished, type DocumentEvent } from "@nexa/shared";
import { loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";
import { onDocumentEvent } from "@/lib/document-events";

export const dynamic = "force-dynamic";
/** The most that Vercel's free plan allows. The browser reconnects by itself afterwards. */
export const maxDuration = 300;

/** Re-reads the row this often. Keeps the connection alive and covers any missed message. */
const REFRESH_MS = 10_000;

/** Streams status changes as Server-Sent Events, and ends when the document is ready or failed. */
export function GET(request: Request, route: DocumentRoute) {
  return withWorkspace(request, async (context) => {
    const { id } = await loadDocument(context, route);
    const encoder = new TextEncoder();
    let close = () => {};

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        let last = "";
        let stop = () => {};
        const send = (event: DocumentEvent) => {
          const json = JSON.stringify(event);
          if (closed) return;
          // An unchanged status becomes a comment, which only keeps the connection open.
          controller.enqueue(encoder.encode(json === last ? ": ping\n\n" : `data: ${json}\n\n`));
          last = json;
          if (isFinished(event.status)) close();
        };
        const refresh = async () => {
          const document = await context.data.getDocument(id);
          if (document) send(documentEventSchema.parse(document));
          else close();
        };
        const timer = setInterval(() => void refresh().catch(() => close()), REFRESH_MS);
        close = () => {
          if (closed) return;
          closed = true;
          clearInterval(timer);
          stop();
          controller.close();
        };
        request.signal.addEventListener("abort", () => close());

        // Subscribe before the first read, so no change can slip between the two.
        try {
          const unsubscribe = await onDocumentEvent(id, send);
          if (closed) unsubscribe();
          else stop = unsubscribe;
        } catch (error) {
          console.error("Live updates unavailable, falling back to polling:", error);
        }
        await refresh().catch(() => close());
      },
      cancel: () => close(),
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  });
}
