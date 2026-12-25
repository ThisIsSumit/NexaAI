"use client";

import {
  apiErrorSchema,
  createDocumentSchema,
  documentEventSchema,
  documentMimeFor,
  isFinished,
  uploadTargetSchema,
  type DocumentStatus,
} from "@nexa/shared";
import { useCallback, useEffect, useRef, useState } from "react";

const MAX_UPLOADS = 3;
/** Browsers allow six connections per site over HTTP/1.1, and every stream holds one. */
const MAX_STREAMS = 3;
const RECONNECT_MS = 5_000;
const OFFLINE = "The connection was lost. Check your internet and try again.";

export interface UploadItem {
  key: string;
  /** Missing until the server has created the document. */
  id?: string;
  name: string;
  sizeBytes: number;
  status: "uploading" | DocumentStatus;
  /** Share of the file sent so far, from 0 to 1. */
  sent: number;
  error?: string | null;
  pageCount?: number | null;
  /** Present for files picked in this tab. */
  file?: File;
  /** What Retry should repeat. Missing when trying again cannot help. */
  retry?: "upload" | "processing";
}

async function post(url: string, body?: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error(OFFLINE);
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    throw new Error(parsed.success ? parsed.data.error : "Something went wrong. Please try again.");
  }
  return json;
}

/** Sends the file straight to storage. Uses XMLHttpRequest because fetch cannot report progress. */
function putFile(url: string, file: File, onProgress: (sent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", documentMimeFor(file.name) ?? "");
    request.upload.onprogress = (event) => onProgress(event.loaded / event.total);
    request.onload = () =>
      request.status < 300 ? resolve() : reject(new Error("The upload failed. Please try again."));
    request.onerror = () => reject(new Error(OFFLINE));
    request.send(file);
  });
}

export function useUploads(initial: UploadItem[]) {
  const [items, setItems] = useState(initial);
  const waiting = useRef<UploadItem[]>([]);
  const active = useRef(0);

  const patch = useCallback((key: string, change: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );
  }, []);

  async function upload({ key, id: existingId, file }: UploadItem) {
    if (!file) return;
    try {
      const { id, uploadUrl } = uploadTargetSchema.parse(
        existingId
          ? await post(`/api/documents/${existingId}/upload-url`)
          : await post("/api/documents", { name: file.name, sizeBytes: file.size }),
      );
      patch(key, { id });
      await putFile(uploadUrl, file, (sent) => patch(key, { sent }));
      await post(`/api/documents/${id}/complete`);
      patch(key, { status: "parsing", sent: 1 });
    } catch (error) {
      const message = error instanceof Error ? error.message : OFFLINE;
      patch(key, { status: "failed", error: message, retry: "upload" });
    }
  }

  function start(...next: UploadItem[]) {
    waiting.current.push(...next);
    while (active.current < MAX_UPLOADS && waiting.current.length > 0) {
      active.current += 1;
      void upload(waiting.current.shift()!).finally(() => {
        active.current -= 1;
        start();
      });
    }
  }

  function add(files: Iterable<File>) {
    const added = [...files].map((file): UploadItem => {
      const base = { key: crypto.randomUUID(), name: file.name, sizeBytes: file.size, sent: 0 };
      const valid = createDocumentSchema.safeParse({ name: file.name, sizeBytes: file.size });
      return valid.success
        ? { ...base, status: "uploading", file }
        : { ...base, status: "failed", error: valid.error.issues[0]?.message };
    });
    setItems((current) => [...added, ...current]);
    start(...added.filter((item) => item.status === "uploading"));
  }

  async function retry(item: UploadItem) {
    if (item.retry === "upload") {
      patch(item.key, { status: "uploading", sent: 0, error: null });
      start(item);
      return;
    }
    patch(item.key, { status: "parsing", error: null });
    try {
      await post(`/api/documents/${item.id}/complete`);
    } catch (error) {
      const message = error instanceof Error ? error.message : OFFLINE;
      patch(item.key, { status: "failed", error: message });
    }
  }

  const dismiss = (key: string) =>
    setItems((current) => current.filter((item) => item.key !== key));

  // Later documents keep processing. Each gets a stream, and its current status, when one frees up.
  const watched = items
    .filter((item) => item.id && item.status !== "uploading" && !isFinished(item.status))
    .slice(0, MAX_STREAMS)
    .map((item) => `${item.key} ${item.id}`)
    .join(",");

  const streams = useRef(new Map<string, () => void>());
  useEffect(() => {
    const open = streams.current;
    const wanted = new Set(watched ? watched.split(",") : []);
    for (const [entry, close] of open) if (!wanted.has(entry)) close();
    for (const entry of wanted) if (!open.has(entry)) connect(entry);

    function connect(entry: string) {
      const [key, id] = entry.split(" ") as [string, string];
      const source = new EventSource(`/api/documents/${id}/events`);
      let timer: number | undefined;
      open.set(entry, () => {
        window.clearTimeout(timer);
        source.close();
        open.delete(entry);
      });
      source.onmessage = (message: MessageEvent<string>) => {
        const event = documentEventSchema.parse(JSON.parse(message.data));
        // Stop before the server closes the stream, or the browser would reconnect.
        if (isFinished(event.status)) source.close();
        patch(key, { ...event, retry: event.status === "failed" ? "processing" : undefined });
      };
      source.onerror = () => {
        // The browser reconnects by itself, except after an error response.
        if (source.readyState !== EventSource.CLOSED) return;
        timer = window.setTimeout(() => {
          open.delete(entry);
          connect(entry);
        }, RECONNECT_MS);
      };
    }
  }, [watched, patch]);

  useEffect(() => {
    const open = streams.current;
    return () => open.forEach((close) => close());
  }, []);

  return { items, add, retry, dismiss };
}
