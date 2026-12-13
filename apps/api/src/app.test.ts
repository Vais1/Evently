import test from "node:test";
import assert from "node:assert/strict";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { localClient, initLocal } from "./db.js";
import { repository } from "./repository.js";
import { app, createApp } from "./app.js";
test("API health", async () =>
  assert.deepEqual(await (await app.request("/api/health")).json(), { ok: true }));

test("public contract, validation, conflicts and redaction", async (t) => {
  const table = `Api${crypto.randomUUID()}`;
  const db = await initLocal(table);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  });
  const repo = repository(db, table);
  const api = createApp(repo);
  const logs: string[] = [];
  t.mock.method(console, "info", (line: string) => logs.push(line));
  const { eventId } = await repo.create("private-owner", {
    title: "Sample",
    description: "Test",
    venue: "Studio",
    capacity: 2,
    startsAt: "2030-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T02:00:00.000Z",
  });
  const path = `/api/events/${eventId}`;
  const guest = { name: "Taylor", email: "test@example.org" };
  const post = (data: unknown) =>
    api.request(`${path}/registrations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  assert.equal((await api.request("/api/events?limit=2")).status, 400);
  assert.equal((await api.request("/api/events/bad!")).status, 400);
  assert.equal((await api.request(path)).status, 404);
  assert.equal((await post(guest)).status, 409);
  await repo.update("private-owner", eventId, { status: "PUBLISHED" });
  for (const body of [
    null,
    {},
    { ...guest, email: "invalid" },
    { ...guest, name: " " },
    { ...guest, ownerId: "other" },
  ]) {
    const res = await post(body);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.requestId, res.headers.get("x-request-id"));
  }
  assert.equal((await post({ ...guest, name: "a".repeat(4096) })).status, 413);
  const details = await (await api.request(path)).json();
  assert.deepEqual(Object.keys(details).sort(), [
    "capacity",
    "description",
    "endsAt",
    "eventId",
    "registeredCount",
    "startsAt",
    "title",
    "venue",
  ]);
  assert.deepEqual(await (await api.request("/api/events")).json(), [details]);
  const first = await post(guest);
  assert.equal(first.status, 201);
  assert.equal(first.headers.get("cache-control"), "no-store");
  const ticket = await first.json();
  assert.ok(ticket.ticketCode === ticket.qrPayload);
  assert.equal((await (await post(guest)).json()).error.code, "DUPLICATE_EMAIL");
  const second = await (await post({ ...guest, email: "other@example.org" })).json();
  assert.ok(second.ticketCode && second.ticketCode !== ticket.ticketCode);
  assert.equal(
    (await (await post({ ...guest, email: "next@example.org" })).json()).error.code,
    "EVENT_FULL",
  );
  await repo.update("private-owner", eventId, { status: "CLOSED" });
  assert.equal((await (await post(guest)).json()).error.code, "EVENT_CLOSED");
  assert.ok(
    [ticket.ticketCode, second.ticketCode, guest.email, guest.name].every(
      (value) => !logs.join("").includes(value),
    ),
  );
});

test("dependency failures do not expose implementation details", async () => {
  const db = localClient();
  const broken = repository(db);
  const api = createApp({
    ...broken,
    published: async () => {
      throw new Error("private details");
    },
  });
  const res = await api.request("/api/events");
  db.destroy();
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes("private details"));
});
