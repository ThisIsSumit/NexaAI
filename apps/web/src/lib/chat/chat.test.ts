import { NOT_FOUND, type ChatEvent, type Source } from "@nexa/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readEvents } from "../sse";
import { writeAnswer } from "./answer";
import { ModelError, streamGemini } from "./model";
import { buildPrompt, FollowUpSplitter, type Prompt } from "./prompt";
import { overLimit, QUESTION_LIMIT, WINDOW_SECONDS } from "./rate-limit";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const id = "7a0e1f0e-7f3b-4c59-9d0c-0d5f1c1f0a01";
const text = "7.2 Either party may end this lease with sixty days' written notice.";
const sources: Source[] = [
  {
    id,
    documentId: id,
    documentName: "Lease.pdf",
    page: 4,
    text,
    charStart: 0,
    charEnd: text.length,
    bbox: null,
  },
];

const bytes = (...pieces: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece));
      controller.close();
    },
  });

it("reads events that arrive in uneven pieces", async () => {
  const events: string[] = [];
  const body = bytes('data: {"a"', ":1}\r\n\r", "\n: ping\n\ndata: b\n\ndata: c");
  for await (const event of readEvents(body)) events.push(event);
  expect(events).toEqual(['{"a":1}', "b", "c"]);
});

describe("buildPrompt", () => {
  it("numbers the sources and keeps the last six messages, without their markers", () => {
    const history = Array.from({ length: 8 }, (_, i) => ({
      role: i % 2 ? ("assistant" as const) : ("user" as const),
      content: `message ${i} [3]`,
    }));
    const { system, messages } = buildPrompt("How long?", sources, history);
    expect(system).toContain("Answer only from the numbered sources. Cite every claim as [n].");
    expect(system).toContain(`reply exactly: ${NOT_FOUND}`);
    expect(messages).toHaveLength(7);
    expect(messages[0]).toEqual({ role: "user", content: "message 2" });
    expect(messages.at(-1)!.content).toContain(`[1] Lease.pdf, p. 4\n${text}`);
    expect(messages.at(-1)!.content).toMatch(/Question: How long\?$/);
  });
});

describe("FollowUpSplitter", () => {
  it("never shows the follow-up block, however the text is cut", () => {
    const whole =
      "Sixty days [1].\n\n- In writing [1]\n\n**FOLLOW-UPS:**\n1. Who may end it?\n- **How?**\nWhy?\nFour?";
    for (let size = 1; size <= whole.length; size += 1) {
      const splitter = new FollowUpSplitter();
      let shown = "";
      for (let at = 0; at < whole.length; at += size)
        shown += splitter.push(whole.slice(at, at + size));
      expect(shown.trim()).toBe("Sixty days [1].\n\n- In writing [1]");
      expect(splitter.finish()).toEqual({
        answer: "Sixty days [1].\n\n- In writing [1]",
        followUps: ["Who may end it?", "How?", "Why?"],
      });
    }
  });
});

describe("writeAnswer", () => {
  async function run(pieces: string[], options: { sources?: Source[]; stopAfter?: number } = {}) {
    const events: ChatEvent[] = [];
    const save = vi.fn(() => Promise.resolve());
    const controller = new AbortController();
    const stream = vi.fn(async function* (_prompt: Prompt, signal: AbortSignal) {
      for (const [i, piece] of pieces.entries()) {
        if (i === options.stopAfter) controller.abort();
        signal.throwIfAborted();
        yield await Promise.resolve(piece);
      }
    });
    await writeAnswer({
      question: "How long?",
      sources: options.sources ?? sources,
      history: [],
      stream,
      save,
      signal: controller.signal,
      send: (event) => events.push(event),
    });
    return { events, save, stream };
  }

  it("streams, then saves only citations that exist", async () => {
    const { events, save } = await run(["Sixty ", "days [1][5].", "\nFOLLOW-UPS:\nHow?"]);
    expect(events).toEqual([
      { type: "delta", text: "Sixty " },
      { type: "delta", text: "days [1][5]." },
      { type: "done", followUps: ["How?"] },
    ]);
    expect(save).toHaveBeenCalledExactlyOnceWith("Sixty days [1].", [
      expect.objectContaining({ n: 1, chunkId: id, quote: text, section: "7.2" }),
    ]);
  });

  it("offers no follow-ups when the answer is not in the documents", async () => {
    const { events, save } = await run([`${NOT_FOUND}\nFOLLOW-UPS:\nHow?`]);
    expect(events.at(-1)).toEqual({ type: "done", followUps: [] });
    expect(save).toHaveBeenCalledWith(NOT_FOUND, []);
  });

  it("does not ask the model when search finds nothing", async () => {
    const { save, stream } = await run(["Made up."], { sources: [] });
    expect(stream).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith(NOT_FOUND, []);
  });

  it("saves the part that was written before Stop", async () => {
    const { save } = await run(["Sixty days [1]", " and more"], { stopAfter: 1 });
    expect(save).toHaveBeenCalledWith("Sixty days [1]", [expect.objectContaining({ n: 1 })]);
    expect((await run(["Sixty"], { stopAfter: 0 })).save).not.toHaveBeenCalled();
  });

  it("reports an empty answer and saves nothing", async () => {
    await expect(run([])).rejects.toThrow(ModelError);
  });
});

describe("streamGemini", () => {
  const prompt = { system: "Rules", messages: [{ role: "assistant" as const, content: "Hi" }] };
  const collect = async (apiKey = "secret") => {
    let all = "";
    const signal = new AbortController().signal;
    for await (const piece of streamGemini(prompt, { apiKey, model: "m" }, signal)) all += piece;
    return all;
  };

  it("joins the text and leaves out the model's thoughts", async () => {
    const event = (part: object) =>
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [part] } }] })}\r\n\r\n`;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          bytes(
            event({ text: "hmm", thought: true }),
            event({ text: "Sixty" }),
            event({ text: "!" }),
            "data: {}\r\n\r\n",
          ),
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    expect(await collect()).toBe("Sixty!");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).not.toContain("secret");
    expect(JSON.parse(init!.body as string)).toMatchObject({ contents: [{ role: "model" }] });
  });

  it("explains failures", async () => {
    await expect(collect("")).rejects.toThrow("LLM_API_KEY is missing");
    const answer = (status: number) =>
      vi.stubGlobal("fetch", () => Promise.resolve(new Response("no", { status })));
    answer(429);
    await expect(collect()).rejects.toThrow("wait a minute");
    answer(403);
    await expect(collect()).rejects.toThrow("Check LLM_API_KEY");
    answer(503);
    await expect(collect()).rejects.toThrow("busy");
  });
});

describe("overLimit", () => {
  const store = (count: number, error: Error | null = null) => {
    const calls = { set: vi.fn(), incr: vi.fn(), ttl: vi.fn() };
    const exec = () =>
      Promise.resolve<[Error | null, unknown][]>([
        [error, "OK"],
        [null, count],
        [null, 90],
      ]);
    return { calls, multi: () => ({ ...calls, exec }) };
  };

  it("allows 30 questions, then says how long to wait", async () => {
    const redis = store(QUESTION_LIMIT);
    expect(await overLimit(redis, "u")).toBeNull();
    expect(redis.calls.set).toHaveBeenCalledWith(expect.any(String), 0, "EX", WINDOW_SECONDS, "NX");
    expect(await overLimit(store(QUESTION_LIMIT + 1), "u")).toBe(90);
  });

  it("lets questions through when Redis fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await overLimit(store(99, new Error("down")), "u")).toBeNull();
  });
});
