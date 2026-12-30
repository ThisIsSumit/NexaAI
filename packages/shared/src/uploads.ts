import { z } from "zod";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_DOCUMENT_PAGES = 500;

/** Browsers report no type, or an inconsistent one, for some of these, so the extension decides. */
export const documentTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
} as const;
export type DocumentMime = (typeof documentTypes)[keyof typeof documentTypes];
export const documentMimeSchema = z.enum(documentTypes);

export function documentMimeFor(fileName: string): DocumentMime | null {
  const extension = /\.([^.]+)$/.exec(fileName)?.[1]?.toLowerCase();
  return extension && Object.hasOwn(documentTypes, extension)
    ? documentTypes[extension as keyof typeof documentTypes]
    : null;
}

export const uploadErrors = {
  type: "Only PDF, DOCX, TXT and MD files are supported.",
  size: "This file is larger than 50 MB.",
  empty: "This file is empty.",
};

/** The body of POST /api/documents. The browser runs the same check before calling it. */
export const createDocumentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(255)
    // eslint-disable-next-line no-control-regex
    .refine((name) => !/[\u0000-\u001f\u007f/\\]/.test(name), "This file name is not allowed.")
    .refine((name) => documentMimeFor(name) !== null, uploadErrors.type),
  sizeBytes: z.int().positive(uploadErrors.empty).max(MAX_UPLOAD_BYTES, uploadErrors.size),
});

export const uploadTargetSchema = z.object({ id: z.uuid(), uploadUrl: z.url() });
export type UploadTarget = z.infer<typeof uploadTargetSchema>;

export const documentIdSchema = z.uuid();
export const apiErrorSchema = z.object({ error: z.string() });

/** `neon deploy` writes the AWS names to .env. They apply only when no S3_ENDPOINT is set. */
function withNeonStorage(value: unknown) {
  const env = value as Record<string, string | undefined>;
  if (env.S3_ENDPOINT || !env.AWS_ENDPOINT_URL_S3) return env;
  return {
    S3_ENDPOINT: env.AWS_ENDPOINT_URL_S3,
    S3_REGION: env.AWS_REGION,
    S3_BUCKET: env.S3_BUCKET,
    S3_ACCESS_KEY_ID: env.AWS_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY: env.AWS_SECRET_ACCESS_KEY,
    S3_FORCE_PATH_STYLE: "true",
  };
}

const s3EnvSchema = z.object({
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.stringbool().default(false),
});

export const storageEnvSchema = z.preprocess(withNeonStorage, s3EnvSchema);

/** Settings for the AWS SDK client, which the web app and worker each create. */
export function s3ClientConfig(env: z.infer<typeof storageEnvSchema>) {
  return {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    // Otherwise presigned URLs demand a checksum that browsers do not send.
    requestChecksumCalculation: "WHEN_REQUIRED" as const,
  };
}
