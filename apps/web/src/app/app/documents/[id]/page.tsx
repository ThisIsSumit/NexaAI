import { documentIdSchema, documentTypes } from "@nexa/shared";
import { notFound, redirect } from "next/navigation";
import { signOut } from "@/auth";
import { AppShell } from "@/components/shell/app-shell";
import { joinChunks } from "@/components/viewer/text-blocks";
import { loadLibrary } from "@/lib/documents";
import { getWorkspaceContext } from "@/lib/workspace";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/signin" });
}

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

  const email = context.user.email ?? "";
  return (
    <AppShell
      user={{ name: context.user.name || email, email }}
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
      current={{ id: document.id, name: document.name, folder: folder.name }}
    />
  );
}
