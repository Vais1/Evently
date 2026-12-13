import test from "node:test";
import assert from "node:assert/strict";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { initLocal } from "./db.js";
import { repository } from "./repository.js";
import { createApp } from "./app.js";
import { configureAuth } from "./auth.js";
import { randomBytes } from "node:crypto";
import { localClient } from "./db.js";
import { config, security, signIn, origin } from "../tests/session.js";
test("Google session works across instances, ownership and allowlist are checked on every request", async (t) => {
  const table = `Auth${crypto.randomUUID()}`;
  const db = await initLocal(table);
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  });
  const provider = security(),
    otherInstance = security();
  const repo = repository(db, table);
  const api = createApp(repo, otherInstance);
  const owner = await signIn(provider, "owner@example.org");
  const second = await signIn(provider, "second@example.org");
  const req = (cookie: string, path = "", data?: object, method = "POST", source = origin) =>
    api.request(`/api/organizer/events${path}`, {
      method: data ? method : "GET",
      headers: { cookie, origin: source, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  assert.equal((await req("")).status, 401);
  assert.equal((await req(await signIn(provider, "denied@example.org"))).status, 403);
  assert.equal((await req(await signIn(security(), "owner@example.org", false))).status, 403);
  const data = {
    title: "Jazz",
    venue: "Hall",
    description: "Live",
    capacity: 1,
    startsAt: "2030-01-01T00:00:00.000Z",
    endsAt: "2030-01-01T01:00:00.000Z",
  };
  assert.equal((await req(owner, "", data, "POST", "https://other.example")).status, 403);
  assert.equal((await req(owner, "", { ...data, ownerId: "other" })).status, 400);
  const saved = await req(owner, "", data);
  assert.equal(saved.status, 201);
  const item = await saved.json();
  assert.equal(item.status, "DRAFT");
  const path = `/${item.eventId}`;
  assert.equal((await req(second, path)).status, 404);
  assert.equal((await req(second, path, { status: "PUBLISHED", version: 1 }, "PATCH")).status, 404);
  assert.equal((await req(owner, path, { status: "PUBLISHED", version: 1 }, "PATCH")).status, 200);
  assert.equal((await req(owner, path, { title: "old", version: 1 }, "PATCH")).status, 409);
  assert.equal((await req(owner, path, { status: "CLOSED", version: 2 }, "PATCH")).status, 200);
  assert.equal((await req(owner, `${path}/registrations`)).status, 200);
  assert.equal((await req(second, `${path}/registrations`)).status, 404);
  assert.equal((await req(owner, `${path}/check-ins`, { ticketCode: "invalid" })).status, 400);
  otherInstance.allowed.clear();
  assert.equal((await req(owner, path)).status, 403);
});

test("stateless cookie expires and a rotated secret rejects earlier sessions", async (t) => {
  const db = localClient();
  t.after(() => db.destroy());
  const repo = repository(db);
  const auth = security();
  const headers = { cookie: await signIn(auth, "owner@example.org") };
  const path = "/api/organizer/session";
  const current = createApp(repo, security());
  assert.equal((await current.request(path, { headers })).status, 200);
  const rotated = createApp(
    repo,
    configureAuth({ ...config, BETTER_AUTH_SECRET: randomBytes(32).toString("hex") }),
  );
  assert.equal((await rotated.request(path, { headers })).status, 401);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 3700000 });
  assert.equal((await current.request(path, { headers })).status, 401);
});
