import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { validate } from "@evently/shared";
import { initLocal } from "./db.js";
import { repository, token } from "./repository.js";
test("name, email and token format", () => {
  assert.ok(validate({ name: " ", email: "bad" }).email);
  assert.ok(validate({ name: " ", email: "bad" }).name);
  const codes = new Set(Array.from({ length: 100 }, token));
  assert.equal(codes.size, 100);
  for (const code of codes) assert.ok(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(code));
});
test("local event lifecycle, transaction races and rollback", async (t) => {
  const TableName = `Test${randomUUID()}`;
  const db = await initLocal(TableName);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName }));
    db.destroy();
  });
  const repo = repository(db, TableName);
  const data = {
    title: "Jazz",
    venue: "Hall",
    description: "Live",
    capacity: 1,
    startsAt: "2030-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T01:00:00.000Z",
  };
  const { eventId: id } = await repo.create("a", data);
  const guest = { name: "Sam", email: "sam@example.org" };
  assert.equal(await repo.register(id, guest), "EVENT_CLOSED");
  assert.equal((await repo.published()).length, 0);
  await assert.rejects(repo.update("b", id, { status: "PUBLISHED" }));
  await repo.update("a", id, { status: "PUBLISHED", title: "New" });
  assert.equal((await repo.owned("a"))[0].title, "New");
  assert.equal((await repo.published())[0].eventId, id);
  const race = await Promise.all(
    Array.from({ length: 12 }, (_, i) => repo.register(id, { ...guest, email: i + guest.email })),
  );
  assert.equal(race.filter((x) => x === "EVENT_FULL").length, 11);
  const winner = race.find((x) => typeof x !== "string");
  assert.ok(winner);
  assert.ok(winner.ticketCode === winner.qrPayload);
  const rows = async () =>
    (await db.send(new ScanCommand({ TableName, ConsistentRead: true }))).Items ?? [];
  const stored = await rows();
  assert.equal(stored.length, 3);
  assert.ok(!JSON.stringify(stored).includes(winner.ticketCode));
  assert.ok(
    stored.some(
      (x) => x.pk === `TICKET#${createHash("sha256").update(winner.ticketCode).digest("hex")}`,
    ),
  );
  assert.equal((await repo.event(id))?.registeredCount, 1);
  await repo.update("a", id, { capacity: 5 });
  const duplicates = await Promise.all(
    [" SAM@example.org ", "sam@EXAMPLE.ORG", "sam@example.org"].map((email) =>
      repo.register(id, { ...guest, email }),
    ),
  );
  assert.equal(duplicates.filter((x) => x === "DUPLICATE_EMAIL").length, 2);
  assert.equal((await rows()).length, 5);
  assert.equal((await repo.event(id))?.registeredCount, 2);
  await assert.rejects(repo.update("a", id, { capacity: 1 }));
  await assert.rejects(repo.attendees("b", id));
  const other = await repo.create("a", data);
  assert.equal(await repo.checkIn("a", other.eventId, winner.ticketCode), "WRONG_EVENT");
  assert.equal(await repo.checkIn("b", id, winner.ticketCode), "FORBIDDEN");
  assert.equal(await repo.checkIn("a", id, token()), "INVALID_TICKET");
  const scans = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      i % 2
        ? repo.recover("a", id, winner.registrationId)
        : repo.checkIn("a", id, winner.ticketCode),
    ),
  );
  assert.equal(
    scans.filter(
      (x) =>
        typeof x !== "string" &&
        x.status === "CHECKED_IN" &&
        x.registrationId === winner.registrationId &&
        !!x.checkedInAt,
    ).length,
    1,
  );
  assert.equal(scans.filter((x) => x === "ALREADY_CHECKED_IN").length, 7);
  assert.equal((await repo.event(id))?.checkedInCount, 1);
  const tickets = await repo.attendees("a", id);
  assert.equal(tickets.length, 2);
  assert.ok(tickets.find((x) => x.registrationId === winner.registrationId)?.checkedInAt);
  await repo.update("a", id, { status: "CLOSED" });
  assert.equal((await repo.published()).length, 0);
  assert.equal(await repo.register(id, guest), "EVENT_CLOSED");

  const retry = await repo.create("a", data);
  await repo.update("a", retry.eventId, { status: "PUBLISHED" });
  const key = "a".repeat(64);
  const issued = await repo.register(retry.eventId, guest, key);
  assert.ok(typeof issued !== "string");
  assert.deepEqual(await repo.register(retry.eventId, guest, key), issued);
  assert.equal(await repo.register(retry.eventId, guest, "b".repeat(64)), "DUPLICATE_EMAIL");
  assert.equal((await repo.event(retry.eventId))?.registeredCount, 1);
  await repo.checkIn("a", retry.eventId, issued.ticketCode);
  assert.equal(await repo.register(retry.eventId, guest, key), "DUPLICATE_EMAIL");
  await repo.update("a", retry.eventId, { status: "CLOSED" });
});

test("an ended event is neither listed nor open for registration", async (t) => {
  const TableName = `Test${randomUUID()}`;
  const db = await initLocal(TableName);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName }));
    db.destroy();
  });
  const repo = repository(db, TableName);
  const { eventId } = await repo.create("a", {
    title: "Past",
    venue: "Hall",
    description: "Done",
    capacity: 5,
    startsAt: "2020-01-01T00:00:00.000Z",
    endsAt: "2020-01-01T01:00:00.000Z",
  });
  await repo.update("a", eventId, { status: "PUBLISHED" });
  assert.equal(
    await repo.register(eventId, { name: "Sam", email: "sam@example.org" }),
    "EVENT_CLOSED",
  );
  assert.equal((await repo.published()).length, 0);
});
