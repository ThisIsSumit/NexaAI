import { randomUUID } from "node:crypto";
import { NotFoundError } from "@nexa/db";
import { chatEnvSchema, chatRequestSchema, parseEnv, type ChatEvent } from "@nexa/shared";
import { ApiError, readJson, withWorkspace } from "@/lib/api";
import { writeAnswer } from "@/lib/chat/answer";
import { ModelError, streamGemini } from "@/lib/chat/model";
import { visitorId } from "@/lib/demo";
import { enforceLimit, limits } from "@/lib/rate-limit";
import { reportError } from "@/lib/report";
import { search } from "@/lib/retrieval";
import { getRedis } from "@/lib/services";

export const maxDuration = 120;

const TITLE_LENGTH = 80;

/**
 * Answers a question about one document. Streams the events in chatEventSchema. In the demo,
 * nothing is saved, because every visitor shares that workspace.
 */
export function POST(request: Request) {
  const handler: Parameters<typeof withWorkspace>[1] = async ({ user, workspace, data, demo }) => {
    const body = chatRequestSchema.parse(await readJson(request));
    const { question, documentId } = body;
    const conversationId = demo ? undefined : body.conversationId;
    if (demo) {
      // In this order, so one visitor cannot use up the total after reaching their own limit.
      await enforceLimit(getRedis(), limits.demoQuestions, visitorId(request.headers));
      await enforceLimit(getRedis(), limits.demoTotal, "all");
    } else await enforceLimit(getRedis(), limits.questions, user.id!);

    const document = await data.getDocument(documentId);
    if (!document) throw new NotFoundError("Document");
    if (document.status !== "ready")
      throw new ApiError(409, "This document is still being processed.");
    const existing = conversationId ? await data.getConversation(conversationId) : null;
    if (conversationId && existing?.documentId !== documentId)
      throw new NotFoundError("Conversation");

    const [history, results] = await Promise.all([
      existing ? data.listMessages(existing.id) : [],
      search(workspace.id, question, { documentIds: [documentId] }),
    ]);
    const sources = results.map((result) => ({
      id: result.id,
      documentId: result.documentId,
      documentName: result.documentName,
      page: result.page,
      text: result.text,
      charStart: result.charStart,
      charEnd: result.charEnd,
      bbox: result.bbox,
    }));
    const conversation =
      existing ??
      (demo
        ? { id: randomUUID() }
        : await data.createConversation({ title: question.slice(0, TITLE_LENGTH), documentId }));
    const config = parseEnv(chatEnvSchema, process.env);

    const stopped = new AbortController();
    request.signal.addEventListener("abort", () => stopped.abort());
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: ChatEvent) => {
          if (!stopped.signal.aborted)
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        };
        try {
          send({ type: "start", conversationId: conversation.id, sources });
          await writeAnswer({
            question,
            sources,
            history,
            send,
            signal: stopped.signal,
            stream: (prompt, signal) =>
              streamGemini(
                prompt,
                {
                  url: config.CHAT_API_URL,
                  apiKey: config.LLM_API_KEY,
                  model: config.CHAT_MODEL,
                },
                signal,
              ),
            save: async (content, citations) => {
              if (demo) return;
              // One after the other, so their times keep them in order.
              const message = { conversationId: conversation.id };
              await data.createMessage({ ...message, role: "user", content: question });
              await data.createMessage({ ...message, role: "assistant", content, citations });
            },
          });
        } catch (error) {
          if (error instanceof ModelError) {
            console.error("Chat failed:", error.message, error.cause ?? "");
            send({ type: "error", message: error.message });
          } else {
            reportError("Chat failed", error);
            send({ type: "error", message: "Something went wrong. Please try again." });
          }
        }
        if (!stopped.signal.aborted) controller.close();
      },
      cancel: () => stopped.abort(),
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  };
  return withWorkspace(request, handler, { allowDemo: true });
}
