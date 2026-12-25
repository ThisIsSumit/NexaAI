import { documentChannel, documentEventSchema, type DocumentEvent } from "@nexa/shared";
import type { Redis } from "ioredis";
import { getRedis } from "@/lib/services";

type Listener = (event: DocumentEvent) => void;

// One Redis connection serves every open stream. Subscribed connections cannot run other commands.
const store = globalThis as typeof globalThis & {
  nexaEvents?: { redis: Redis; listeners: Map<string, Set<Listener>> };
};

function getEvents() {
  if (!store.nexaEvents) {
    const redis = getRedis().duplicate();
    const listeners = new Map<string, Set<Listener>>();
    redis.on("error", (error: Error) => console.error("Redis error:", error.message || error));
    redis.on("message", (channel: string, message: string) => {
      const event = documentEventSchema.safeParse(JSON.parse(message));
      if (event.success) listeners.get(channel)?.forEach((listener) => listener(event.data));
    });
    store.nexaEvents = { redis, listeners };
  }
  return store.nexaEvents;
}

/** Resolves once subscribed. Call the result to stop listening. */
export async function onDocumentEvent(documentId: string, listener: Listener) {
  const { redis, listeners } = getEvents();
  const channel = documentChannel(documentId);
  const existing = listeners.get(channel) ?? new Set<Listener>();
  listeners.set(channel, existing.add(listener));

  const stop = () => {
    existing.delete(listener);
    if (existing.size > 0 || listeners.get(channel) !== existing) return;
    listeners.delete(channel);
    redis.unsubscribe(channel).catch(() => {});
  };
  try {
    await redis.subscribe(channel);
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
