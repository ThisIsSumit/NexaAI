"use client";

import { documentEventSchema, isFinished, type DocumentEvent } from "@nexa/shared";
import { useEffect, useRef } from "react";

const RECONNECT_MS = 5_000;

/** Follows the live status of these documents. Each one holds a connection, so keep it short. */
export function useDocumentEvents(
  ids: string[],
  onEvent: (documentId: string, event: DocumentEvent) => void,
) {
  const watched = ids.join(",");
  const streams = useRef(new Map<string, () => void>());
  const listener = useRef(onEvent);
  useEffect(() => {
    listener.current = onEvent;
  });

  useEffect(() => {
    const open = streams.current;
    const wanted = new Set(watched ? watched.split(",") : []);
    for (const [id, close] of open) if (!wanted.has(id)) close();
    for (const id of wanted) if (!open.has(id)) connect(id);

    function connect(id: string) {
      const source = new EventSource(`/api/documents/${id}/events`);
      let timer: number | undefined;
      open.set(id, () => {
        window.clearTimeout(timer);
        source.close();
        open.delete(id);
      });
      source.onmessage = (message: MessageEvent<string>) => {
        const event = documentEventSchema.parse(JSON.parse(message.data));
        // Stop before the server closes the stream, or the browser would reconnect.
        if (isFinished(event.status)) source.close();
        listener.current(id, event);
      };
      source.onerror = () => {
        // The browser reconnects by itself, except after an error response.
        if (source.readyState !== EventSource.CLOSED) return;
        timer = window.setTimeout(() => {
          open.delete(id);
          connect(id);
        }, RECONNECT_MS);
      };
    }
  }, [watched]);

  useEffect(() => {
    const open = streams.current;
    return () => open.forEach((close) => close());
  }, []);
}
