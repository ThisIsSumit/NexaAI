import { questionSchema, searchOptionsSchema } from "@nexa/shared";
import { errorResponse, withWorkspace } from "@/lib/api";
import { RetrievalError, search } from "@/lib/retrieval";

const querySchema = searchOptionsSchema.extend({ q: questionSchema });

/** Development only: /api/debug/search?q=...&k=8&documentId=... (documentId can be repeated). */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return errorResponse(404, "Not found");
  return withWorkspace(async ({ workspace }) => {
    const params = new URL(request.url).searchParams;
    const { q, ...options } = querySchema.parse({
      q: params.get("q") ?? "",
      k: params.get("k") ?? undefined,
      documentIds: params.has("documentId") ? params.getAll("documentId") : undefined,
    });
    try {
      const started = performance.now();
      const results = await search(workspace.id, q, options);
      const tookMs = Math.round(performance.now() - started);
      return Response.json({ question: q, tookMs, results });
    } catch (error) {
      if (!(error instanceof RetrievalError)) throw error;
      console.error("Search failed:", error.message, error.cause ?? "");
      return errorResponse(503, error.message);
    }
  });
}
