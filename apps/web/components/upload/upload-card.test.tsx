import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatSize, UploadCard } from "./upload-card";
import type { UploadItem } from "./use-uploads";

const render = (item: Partial<UploadItem>) =>
  renderToStaticMarkup(
    <UploadCard
      item={{ key: "k", id: "1", name: "a.pdf", sizeBytes: 1, sent: 0, status: "parsing", ...item }}
      onRetry={() => {}}
      onDismiss={() => {}}
    />,
  );

describe("UploadCard", () => {
  it("shows Open only when ready", () => {
    expect(render({ status: "ready" })).toContain("Open a.pdf");
    expect(render({ status: "embedding" })).not.toContain("Open a.pdf");
  });

  it("shows the error, with Retry only when that can help", () => {
    const retryable = render({ status: "failed", error: "It broke", retry: "processing" });
    expect(retryable).toContain("It broke");
    expect(retryable).toContain("Retry a.pdf");
    const rejected = render({ status: "failed", error: "Wrong type" });
    expect(rejected).not.toContain("Retry a.pdf");
    expect(rejected).toContain("Dismiss a.pdf");
  });
});

it("formats sizes", () => {
  expect([500, 2_048, 2_516_582].map(formatSize)).toEqual(["500 B", "2 KB", "2.4 MB"]);
});
