import { NotFoundError, ReadOnlyError } from "@nexa/db";
import { documentIdSchema } from "@nexa/shared";
import { z } from "zod";
import { RetrievalError } from "@/lib/retrieval";
import { ApiError } from "@/lib/api-error";
import { DEMO_READ_ONLY } from "@/lib/demo";
import { reportError } from "@/lib/report";
import { getWorkspaceContext } from "@/lib/workspace";

export { ApiError };

type Context = NonNullable<Awaited<ReturnType<typeof getWorkspaceContext>>>;

export const errorResponse = (status: number, error: string) =>
  Response.json({ error }, { status });

/** Every request body is a few short fields. Files go straight to storage. */
const MAX_BODY_CHARS = 16_000;

export async function readJson(request: Request): Promise<unknown> {
  const tooLarge = () => new ApiError(413, "This request is too large.");
  if (Number(request.headers.get("content-length")) > MAX_BODY_CHARS) throw tooLarge();
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) throw tooLarge();
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid request");
  }
}

/**
 * Runs a handler with the visitor's workspace, and turns errors into JSON responses. In the public
 * demo, only GET is allowed unless the route says otherwise.
 */
export async function withWorkspace(
  request: Request,
  handler: (context: Context) => Promise<Response>,
  { allowDemo = request.method === "GET" }: { allowDemo?: boolean } = {},
) {
  try {
    const context = await getWorkspaceContext();
    if (!context) return errorResponse(401, "Unauthorized");
    if (context.demo && !allowDemo) return errorResponse(403, DEMO_READ_ONLY);
    return await handler(context);
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.status, error.message);
    if (error instanceof NotFoundError) return errorResponse(404, error.message);
    if (error instanceof ReadOnlyError) return errorResponse(403, DEMO_READ_ONLY);
    if (error instanceof z.ZodError)
      return errorResponse(400, error.issues[0]?.message ?? "Invalid request");
    if (error instanceof RetrievalError) {
      console.error("Search failed:", error.message, error.cause ?? "");
      return errorResponse(503, error.message);
    }
    reportError("API error", error);
    return errorResponse(500, "Something went wrong. Please try again.");
  }
}

export interface DocumentRoute {
  params: Promise<{ id: string }>;
}

/** Loads the document named in the URL, if it is in this workspace. */
export async function loadDocument({ data }: Context, { params }: DocumentRoute) {
  const id = documentIdSchema.safeParse((await params).id);
  const document = id.success ? await data.getDocument(id.data) : null;
  if (!document) throw new NotFoundError("Document");
  return document;
}
