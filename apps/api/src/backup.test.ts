import { gzipSync, gunzipSync } from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { initLocal } from "./db.js";
import { repository } from "./repository.js";
import { snapshot, restore } from "../ops/backup.js";
test("compressed logical restore preserves registrations and rejects existing data", async (t) => {
  const source = `Backup${crypto.randomUUID()}`;
  const dest = `EventlyRestore-${crypto.randomUUID()}`;
  const db = await initLocal(source);
  const copy = await initLocal(dest);
  t.after(async () => {
    for (const TableName of [source, dest]) await db.send(new DeleteTableCommand({ TableName }));
    db.destroy();
    copy.destroy();
  });
  const repo = repository(db, source);
  const { eventId } = await repo.create("demo", {
    title: "Show",
    venue: "Hall",
    description: "Show",
    capacity: 3,
    startsAt: "2030-02-02T12:00:00.000Z",
    endsAt: "2030-02-02T13:00:00.000Z",
  });
  await repo.update("demo", eventId, { status: "PUBLISHED" });
  const ticket = await repo.register(eventId, { name: "Sam", email: "sam@example.org" });
  assert.ok(typeof ticket !== "string");
  const { body, count } = await snapshot(db, source);
  assert.equal(count, 3);
  await assert.rejects(restore(db, "EventlyData", body));
  const parsed = JSON.parse(gunzipSync(body).toString());
  const duplicate = gzipSync(
    JSON.stringify({ ...parsed, items: [...parsed.items, parsed.items[0]] }),
  );
  await assert.rejects(restore(copy, dest, duplicate), /Inconsistent/);
  parsed.items.find((item: { sk: string }) => item.sk.startsWith("EMAIL#")).registrationId =
    "unexpected";
  await assert.rejects(restore(copy, dest, gzipSync(JSON.stringify(parsed))), /Inconsistent/);
  await assert.rejects(restore(copy, dest, body.subarray(0, 20)));
  assert.equal(await restore(copy, dest, body), 3);
  await assert.rejects(restore(copy, dest, body));
  const admitted = await repository(copy, dest).checkIn("demo", eventId, ticket.ticketCode);
  assert.ok(
    typeof admitted !== "string" &&
      admitted.status === "CHECKED_IN" &&
      admitted.attendeeName === "Sam",
  );
});
