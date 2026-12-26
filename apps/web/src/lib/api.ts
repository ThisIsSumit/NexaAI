import { NotFoundError } from "@nexa/db";
import { documentIdSchema } from "@nexa/shared";
import { z } from "zod";
import { RetrievalError } from "@/lib/retrieval";
import { getWorkspaceContext } from "@/lib/workspace";

type Context = NonNullable<Awaited<ReturnType<typeof getWorkspaceContext>>>;

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorResponse = (status: number, error: string) =>
  Response.json({ error }, { status });

/** Runs a handler with the signed-in user's workspace, and turns errors into JSON responses. */
export async function withWorkspace(handler: (context: Context) => Promise<Response>) {
  try {
    const context = await getWorkspaceContext();
    if (!context) return errorResponse(401, "Unauthorized");
    return await handler(context);
  } catch (error) {
    if (error instanceof ApiError) return errorResponse(error.status, error.message);
    if (error instanceof NotFoundError) return errorResponse(404, error.message);
    if (error instanceof z.ZodError)
      return errorResponse(400, error.issues[0]?.message ?? "Invalid request");
    if (error instanceof RetrievalError) {
      console.error("Search failed:", error.message, error.cause ?? "");
      return errorResponse(503, error.message);
    }
    console.error("API error:", error);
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
