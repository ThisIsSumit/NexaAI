import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { parseEnv, s3ClientConfig, SNIFF_BYTES, storageEnvSchema } from "@nexa/shared";

const UPLOAD_URL_SECONDS = 15 * 60;

let storage: { client: S3Client; bucket: string } | undefined;

function getStorage() {
  if (!storage) {
    const env = parseEnv(storageEnvSchema, process.env);
    storage = { client: new S3Client(s3ClientConfig(env)), bucket: env.S3_BUCKET };
  }
  return storage;
}

interface UploadObject {
  storageKey: string;
  mime: string;
  sizeBytes: number;
}

/** The size and type are part of the signature, so storage refuses anything else. */
export function createUploadUrl({ storageKey, mime, sizeBytes }: UploadObject) {
  const { client, bucket } = getStorage();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: storageKey,
    ContentType: mime,
    ContentLength: sizeBytes,
  });
  return getSignedUrl(client, command, {
    expiresIn: UPLOAD_URL_SECONDS,
    signableHeaders: new Set(["host", "content-type", "content-length"]),
  });
}

/** Reads a file, or the part named by an HTTP Range header. */
export function readObject(storageKey: string, range: string | undefined, signal: AbortSignal) {
  const { client, bucket } = getStorage();
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: storageKey, Range: range }), {
    abortSignal: signal,
  });
}

/** The first bytes of a file, for checking its type. */
export async function readStart(storageKey: string) {
  const { client, bucket } = getStorage();
  const range = `bytes=0-${SNIFF_BYTES - 1}`;
  const object = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: storageKey, Range: range }),
  );
  return object.Body!.transformToByteArray();
}

export async function deleteObject(storageKey: string) {
  const { client, bucket } = getStorage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: storageKey }));
}

/** Null when nothing has been uploaded yet. */
export async function getUploadedSize(storageKey: string) {
  const { client, bucket } = getStorage();
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: storageKey }));
    return head.ContentLength ?? 0;
  } catch (error) {
    if (error instanceof NotFound) return null;
    throw error;
  }
}
