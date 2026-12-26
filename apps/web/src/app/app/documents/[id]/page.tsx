import { documentIdSchema, documentTypes, joinChunks } from "@nexa/shared";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { loadLibrary } from "@/lib/documents";
import { signOutAction } from "@/lib/sign-out";
import { getWorkspaceContext, shellUser } from "@/lib/workspace";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await getWorkspaceContext();
  if (!context) redirect("/signin");

  const id = documentIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [library, row] = await Promise.all([
    loadLibrary(context.data),
    context.data.getDocument(id.data),
  ]);
  const folder = library.find(({ documents }) => documents.some((item) => item.id === id.data));
  const document = folder?.documents.find((item) => item.id === id.data);
  if (!folder || !document || !row) notFound();
  if (document.status !== "ready") redirect("/app/upload");

  const text =
    row.mime === documentTypes.pdf ? null : joinChunks(await context.data.listChunks(row.id));
  const conversation = await context.data.getLatestConversation(document.id);
  const messages = conversation ? await context.data.listMessages(conversation.id) : [];

  return (
    <AppShell
      user={shellUser(context.user)}
      signOut={signOutAction}
      library={library}
      text={text}
      chat={{
        conversationId: conversation?.id ?? null,
        messages: messages.map(({ id, role, content, citations }) => ({
          id,
          role,
          content,
          citations,
        })),
      }}
      current={{
        id: document.id,
        name: document.name,
        folder: folder.name,
        pageCount: document.pageCount,
      }}
    />
  );
}
