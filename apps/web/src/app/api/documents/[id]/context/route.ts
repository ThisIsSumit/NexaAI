import { joinChunks, passageRangeSchema, surroundings, type PassageContext } from "@nexa/shared";
import { loadDocument, withWorkspace, type DocumentRoute } from "@/lib/api";

/** The sentences just before and after a cited passage. */
export function GET(request: Request, route: DocumentRoute) {
  return withWorkspace(request, async (context) => {
    const { id } = await loadDocument(context, route);
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const { page, start, end } = passageRangeSchema.parse(query);
    const chunks = await context.data.listChunks(id, page);
    return Response.json(surroundings(joinChunks(chunks), start, end) satisfies PassageContext);
  });
}
