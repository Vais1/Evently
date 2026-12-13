import test from "node:test";
import assert from "node:assert/strict";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import sharp from "sharp";
import { initLocal } from "./db.js";
import { repository, StaleEvent } from "./repository.js";
import { createApp } from "./app.js";
import { ownerId } from "./auth.js";
import { csv, validateImage, bannerLimit } from "./storage.js";
import { security, signIn, origin } from "../tests/session.js";
test("CSV escapes formulas, commas, quotes and newlines", () => {
  const names = ["=1", " +1", "-1", "@cmd", "\tx", '"quoted",\ntext'];
  const result = csv(
    names.map((attendeeName, i) => ({
      attendeeName,
      email: "a@example.org",
      registrationId: String(i),
      registeredAt: "date",
      status: "REGISTERED",
    })),
  );
  for (const name of names.slice(0, 5)) assert.ok(result.includes(`"'${name}"`));
  assert.ok(result.includes('"""quoted"",\ntext"'));
});
test("image decoding, ownership, upload bounds and uncommitted banner cleanup", async (t) => {
  const image = await sharp({ create: { width: 32, height: 32, channels: 3, background: "green" } })
    .jpeg()
    .toBuffer();
  assert.ok(await validateImage(image, "image/jpeg"));
  assert.ok(!(await validateImage(image, "image/png")));
  assert.ok(!(await validateImage(image.subarray(0, 10), "image/jpeg")));
  const table = `Banner${crypto.randomUUID()}`;
  const db = await initLocal(table);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  });
  const repo = repository(db, table),
    service = security();
  const owner = "owner@example.org";
  const item = await repo.create(ownerId(owner), {
    title: "Test",
    description: "Test",
    venue: "Hall",
    startsAt: "2030-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T01:00:00.000Z",
    capacity: 1,
  });
  const key = `banners/${item.eventId}/new.jpg`;
  const ops: string[] = [];
  const api = createApp(
    {
      ...repo,
      update: async () => {
        throw new StaleEvent();
      },
    },
    service,
    {
      banner: async () => {
        ops.push("write");
        return key;
      },
      remove: async (k) => {
        ops.push(k);
      },
      download: async () => "",
      report: async () => "",
    },
  );
  const path = `/api/organizer/events/${item.eventId}`;
  const request = (cookie: string, body: Buffer, route = "/banner") =>
    api.request(path + route, {
      method: "POST",
      body: new Uint8Array(body),
      headers: {
        origin,
        cookie,
        "content-type": "image/jpeg",
        "content-length": String(body.length),
      },
    });
  const foreign = await signIn(service, "second@example.org");
  for (const route of ["/banner", "/exports", "/check-ins"])
    assert.equal((await request(foreign, image, route)).status, 404);
  assert.equal(
    (await api.request(`${path}/registrations`, { headers: { cookie: foreign } })).status,
    404,
  );
  const cookie = await signIn(service, owner);
  assert.equal((await request(cookie, Buffer.alloc(bannerLimit + 1))).status, 413);
  assert.equal(
    (
      await api.request(`${path}/banner`, {
        method: "POST",
        headers: { origin, cookie, "content-type": "image/jpeg", "if-match": '"0"' },
        body: new Uint8Array(image),
      })
    ).status,
    409,
  );
  assert.deepEqual(ops, []);
  assert.equal((await request(cookie, image)).status, 409);
  assert.deepEqual(ops, ["write", key]);
});

test("an incomplete or stale attendee index cannot silently produce an export", async (t) => {
  const table = `Export${crypto.randomUUID()}`;
  const db = await initLocal(table);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  });
  const repo = repository(db, table);
  const service = security(),
    email = "owner@example.org",
    owner = ownerId(email);
  const cookie = await signIn(service, email);
  const { eventId } = await repo.create(owner, {
    title: "Show",
    description: "Music",
    venue: "Hall",
    startsAt: "2030-01-01T12:00:00.000Z",
    endsAt: "2030-01-01T13:00:00.000Z",
    capacity: 1,
  });
  await repo.update(owner, eventId, { status: "PUBLISHED" });
  const guest = await repo.register(eventId, { name: "Guest", email: "guest@example.org" });
  assert.ok(typeof guest !== "string");
  let rows: Awaited<ReturnType<typeof repo.attendees>> = [];
  const exports: string[] = [];
  const api = createApp({ ...repo, attendees: async () => rows }, service, {
    banner: async () => "",
    download: async () => "",
    remove: async () => {},
    report: async (id) => {
      exports.push(id);
      return "synthetic";
    },
  });
  const report = () =>
    api.request(`/api/organizer/events/${eventId}/exports`, {
      method: "POST",
      headers: { origin, cookie },
    });
  assert.equal((await report()).status, 409);
  rows = await repo.attendees(owner, eventId);
  await repo.checkIn(owner, eventId, guest.ticketCode);
  assert.equal((await report()).status, 409);
  assert.deepEqual(exports, []);
  rows = await repo.attendees(owner, eventId);
  assert.equal((await report()).status, 200);
  assert.deepEqual(exports, [eventId]);
});
