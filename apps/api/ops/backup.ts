import { createHash } from "node:crypto";
// Operator-only. Never mounted on the API or packaged in the web release.
import { gzipSync, gunzipSync } from "node:zlib";
import { isDeepStrictEqual } from "node:util";
import { type DynamoDBDocumentClient, ScanCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { type S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

type Row = Record<string, unknown>;
async function scan(db: DynamoDBDocumentClient, TableName: string) {
  const rows: Row[] = [];
  let cursor: Row | undefined;
  do {
    const result = await db.send(
      new ScanCommand({ TableName, ConsistentRead: true, ExclusiveStartKey: cursor }),
    );
    rows.push(...(result.Items ?? []));
    cursor = result.LastEvaluatedKey;
  } while (cursor);
  return rows;
}
// Validate the whole snapshot before the first write. A scan across ongoing
// transactions can otherwise combine counters, claims and tickets from different times.
function checkSnapshot(items: Row[]) {
  const events = new Map<string, Row>();
  const claims = new Map<string, unknown>();
  const tickets: Row[] = [];
  const counts = new Map<string, { registered: number; checked: number }>();
  const invalid = () => {
    throw new Error("Inconsistent Evently snapshot");
  };
  for (const row of items) {
    const { pk, sk } = row;
    if (typeof pk !== "string" || typeof sk !== "string") throw new Error("Missing record key");
    if (
      pk.startsWith("EVENT#") &&
      sk === "META" &&
      pk === `EVENT#${row.eventId}` &&
      !events.has(pk)
    ) {
      events.set(pk, row);
    } else if (pk.startsWith("EVENT#") && /^EMAIL#[a-f0-9]{64}$/.test(sk) && !claims.has(pk + sk)) {
      claims.set(pk + sk, row.registrationId);
    } else if (
      /^TICKET#[a-f0-9]{64}$/.test(pk) &&
      sk === "META" &&
      typeof row.email === "string" &&
      typeof row.registrationId === "string" &&
      (row.status === "REGISTERED" || row.status === "CHECKED_IN")
    ) {
      tickets.push(row);
    } else invalid();
  }
  if (new Set(tickets.map((row) => row.pk)).size !== tickets.length) invalid();
  for (const ticket of tickets) {
    const pk = `EVENT#${ticket.eventId}`;
    const claim = `${pk}EMAIL#${createHash("sha256").update(String(ticket.email)).digest("hex")}`;
    if (!events.has(pk) || claims.get(claim) !== ticket.registrationId) invalid();
    claims.delete(claim);
    const total = counts.get(pk) ?? { registered: 0, checked: 0 };
    total.registered++;
    if (ticket.status === "CHECKED_IN") total.checked++;
    counts.set(pk, total);
  }
  if (claims.size) invalid();
  for (const [key, event] of events) {
    const total = counts.get(key);
    if (
      event.registeredCount !== (total?.registered ?? 0) ||
      event.checkedInCount !== (total?.checked ?? 0)
    )
      invalid();
  }
}
export async function snapshot(db: DynamoDBDocumentClient, source: string) {
  const items = await scan(db, source);
  checkSnapshot(items);
  const body = gzipSync(JSON.stringify({ version: 1, items }));
  return { body, count: items.length };
}
export async function restore(db: DynamoDBDocumentClient, table: string, body: Uint8Array) {
  if (!/^EventlyRestore-[A-Za-z0-9-]+$/.test(table))
    throw new Error("Use a pre-created temporary restore table");
  const { version, items } = JSON.parse(gunzipSync(body).toString());
  if (
    version !== 1 ||
    !Array.isArray(items) ||
    items.some((row) => typeof row?.pk !== "string" || typeof row?.sk !== "string")
  )
    throw new Error("Invalid snapshot");
  checkSnapshot(items);
  if ((await scan(db, table)).length) throw new Error("Restore table must be empty");
  for (const Item of items)
    await db.send(
      new PutCommand({ TableName: table, Item, ConditionExpression: "attribute_not_exists(pk)" }),
    );
  const key = (row: Row) => JSON.stringify([row.pk, row.sk]);
  const readback = await scan(db, table);
  const byId = new Map(readback.map((row) => [key(row), row]));
  if (
    readback.length !== items.length ||
    !items.every((row) => isDeepStrictEqual(row, byId.get(key(row))))
  )
    throw new Error("Verification failed");
  return items.length;
}

export async function run(
  db: DynamoDBDocumentClient,
  s3: S3Client,
  Bucket: string,
  account: string,
  args: string[],
) {
  const [action, Key, table] = args;
  if (action === "backup" && args.length === 1) {
    const { body, count } = await snapshot(db, "EventlyData");
    const path = `backups/${new Date().toISOString()}/EventlyData.json.gz`;
    await s3.send(
      new PutObjectCommand({
        Bucket,
        Key: path,
        Body: body,
        ServerSideEncryption: "AES256",
        ContentType: "application/gzip",
        ExpectedBucketOwner: account,
        IfNoneMatch: "*",
      }),
    );
    return { path, count };
  }
  if (
    action === "restore" &&
    args.length === 3 &&
    /^backups\/[0-9T:Z.-]+\/EventlyData\.json\.gz$/.test(Key)
  ) {
    const result = await s3.send(
      new GetObjectCommand({ Bucket, Key, ExpectedBucketOwner: account }),
    );
    if (!result.Body) throw new Error("Missing data");
    return { verified: await restore(db, table, await result.Body.transformToByteArray()) };
  }
  throw new Error("Use backup or restore KEY TEMP_TABLE");
}
