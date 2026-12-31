import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { supabase } from "./db";

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "mazel-uploads";

function s3Client() {
  const endpoint =
    process.env.SUPABASE_S3_ENDPOINT ||
    (process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL.replace(/\/$/, "")}/storage/v1/s3` : "");
  const accessKeyId =
    process.env.SUPABASE_S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey =
    process.env.SUPABASE_S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) return null;

  return new S3Client({
    endpoint,
    region: process.env.SUPABASE_S3_REGION || process.env.AWS_REGION || "us-east-1",
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });
}

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(-120);
}

export async function uploadPrivate(
  bytes: Buffer,
  name: string,
  contentType: string,
): Promise<{ public_id: string; format: string }> {
  const key = `mazel/${randomUUID()}-${safeName(name)}`;
  const client = s3Client();

  if (client) {
    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
    );
  } else {
    const { data, error } = await supabase().storage.from(BUCKET).upload(key, bytes, {
      contentType,
      upsert: false,
    });
    if (error) throw new Error("Storage: " + error.message);
    if (!data?.path) throw new Error("Storage: upload did not return a file path");
  }

  return { public_id: key, format: contentType };
}

export async function privateLink(publicId: string) {
  const client = s3Client();

  if (client) {
    return getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: publicId,
        ResponseContentDisposition: "attachment",
      }),
      { expiresIn: 60 },
    );
  }

  const { data, error } = await supabase().storage
    .from(BUCKET)
    .createSignedUrl(publicId, 60, { download: true });
  if (error) throw new Error("Storage: " + error.message);
  if (!data?.signedUrl) throw new Error("Storage: signed URL could not be created");
  return data.signedUrl;
}
