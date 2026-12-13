import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type { Attendee } from "@evently/shared";

export function csv(rows: Attendee[]) {
  function cell(value: string) {
    const safe = /^[\s\p{Cc}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return `${[
    "Name,Email,Registered (UTC),Status,Checked in (UTC)",
    ...rows.map((r) =>
      [r.attendeeName, r.email, r.registeredAt, r.status, r.checkedInAt ?? ""].map(cell).join(","),
    ),
  ].join("\r\n")}\r\n`;
}
export const bannerLimit = 5 * 1024 * 1024;
export async function validateImage(data: Buffer, type: string) {
  if (!data.length || data.length > bannerLimit || !["image/jpeg", "image/png"].includes(type))
    return;
  try {
    const image = sharp(data, { limitInputPixels: 16000000, failOn: "warning" });
    const info = await image.metadata();
    if (
      `image/${info.format}` !== type ||
      !["png", "jpeg"].includes(info.format) ||
      (info.pages ?? 1) > 1
    )
      return;
    // Decode and re-encode to reject damaged data and strip embedded metadata.
    const body = await image.rotate().toBuffer();
    if (body.length <= bannerLimit) return body;
  } catch {
    return;
  }
}
export function objects(client: S3Client, Bucket: string) {
  const download = (Key: string) =>
    getSignedUrl(client, new GetObjectCommand({ Bucket, Key }), { expiresIn: 300 });
  const remove = async (Key: string) => {
    await client.send(new DeleteObjectCommand({ Bucket, Key }));
  };
  return {
    download,
    remove,
    async banner(id: string, Body: Buffer, ContentType: string) {
      const Key = `banners/${id}/${randomUUID()}${ContentType === "image/png" ? ".png" : ".jpg"}`;
      await client.send(
        new PutObjectCommand({ Bucket, Key, Body, ContentType, ServerSideEncryption: "AES256" }),
      );
      return Key;
    },
    async report(id: string, rows: Attendee[]) {
      const Key = `exports/${id}/${randomUUID()}.csv`;
      await client.send(
        new PutObjectCommand({
          Bucket,
          Key,
          Body: Buffer.from(csv(rows)),
          ContentType: "text/csv; charset=utf-8",
          ContentDisposition: 'attachment; filename="attendance.csv"',
          ServerSideEncryption: "AES256",
          CacheControl: "private,no-store",
        }),
      );
      return download(Key);
    },
  };
}
export type Objects = ReturnType<typeof objects>;
export function storage() {
  if (process.env.EVENTLY_STORAGE !== "aws") return;
  if (!process.env.EVENTLY_BUCKET) throw new Error("Missing EVENTLY_BUCKET");
  return objects(new S3Client({ region: "us-east-1" }), process.env.EVENTLY_BUCKET);
}
export async function withBanner<T extends { eventId: string }>(
  data: T,
  key: string | undefined,
  store?: Objects,
) {
  return key && store && key.startsWith(`banners/${data.eventId}/`)
    ? { ...data, bannerUrl: await store.download(key) }
    : data;
}
