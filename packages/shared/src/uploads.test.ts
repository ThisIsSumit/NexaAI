import { describe, expect, it } from "vitest";
import {
  createDocumentSchema,
  documentMimeFor,
  MAX_UPLOAD_BYTES,
  s3ClientConfig,
  storageEnvSchema,
} from "./uploads";

describe("createDocumentSchema", () => {
  const ok = (name: string, sizeBytes = 10) =>
    createDocumentSchema.safeParse({ name, sizeBytes }).success;

  it("accepts the four types, whatever the case", () => {
    for (const name of ["a.pdf", "B.PDF", "c.docx", "d.txt", "e.v2.md"])
      expect(ok(name)).toBe(true);
  });

  it("rejects other types and unsafe names", () => {
    for (const name of [
      "a.exe",
      "a.pdf.zip",
      "pdf",
      "a.doc",
      "a.constructor",
      "../a.pdf",
      "a\0.pdf",
    ])
      expect(ok(name), name).toBe(false);
  });

  it("enforces the size limit", () => {
    expect(ok("a.pdf", MAX_UPLOAD_BYTES)).toBe(true);
    expect(ok("a.pdf", MAX_UPLOAD_BYTES + 1)).toBe(false);
    expect(ok("a.pdf", 0)).toBe(false);
  });
});

it("maps names to types", () => {
  expect(documentMimeFor("notes.md")).toBe("text/markdown");
  expect(documentMimeFor("notes")).toBeNull();
});

describe("storageEnvSchema", () => {
  const neon = {
    S3_BUCKET: "assets",
    AWS_ENDPOINT_URL_S3: "https://neon.example",
    AWS_REGION: "us-east-2",
    AWS_ACCESS_KEY_ID: "neon-id",
    AWS_SECRET_ACCESS_KEY: "neon-secret",
  };
  const minio = {
    S3_ENDPOINT: "http://localhost:9000",
    S3_REGION: "us-east-1",
    S3_ACCESS_KEY_ID: "minio-id",
    S3_SECRET_ACCESS_KEY: "minio-secret",
  };

  it("uses Neon's variables when there is no S3_ENDPOINT", () => {
    expect(s3ClientConfig(storageEnvSchema.parse(neon))).toMatchObject({
      endpoint: "https://neon.example",
      region: "us-east-2",
      forcePathStyle: true,
      credentials: { accessKeyId: "neon-id", secretAccessKey: "neon-secret" },
    });
  });

  it("prefers S3_ENDPOINT, without mixing in Neon's keys", () => {
    expect(s3ClientConfig(storageEnvSchema.parse({ ...neon, ...minio }))).toMatchObject({
      endpoint: "http://localhost:9000",
      credentials: { accessKeyId: "minio-id", secretAccessKey: "minio-secret" },
    });
  });
});
