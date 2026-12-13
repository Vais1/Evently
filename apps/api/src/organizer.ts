import { type Objects, withBanner, validateImage, bannerLimit } from "./storage.js";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import type { EventFields, ManagedEvent } from "@evently/shared";
import { type repository, summary, StaleEvent } from "./repository.js";
import { type configureAuth, ownerId } from "./auth.js";
import { fail, type Env } from "./errors.js";

type Repo = ReturnType<typeof repository>;
type Item = NonNullable<Awaited<ReturnType<Repo["event"]>>>;
type Private = Env & { Variables: { owner: string; email: string; item: Item } };
function fields(input: Record<string, unknown>): EventFields | null {
  const { title, description, venue, startsAt, endsAt, capacity } = input;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 140 ||
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 5000 ||
    typeof venue !== "string" ||
    !venue.trim() ||
    venue.length > 240 ||
    typeof startsAt !== "string" ||
    typeof endsAt !== "string" ||
    !Number.isFinite(Date.parse(startsAt)) ||
    !Number.isFinite(Date.parse(endsAt)) ||
    new Date(startsAt).toISOString() !== startsAt ||
    new Date(endsAt).toISOString() !== endsAt ||
    endsAt <= startsAt ||
    typeof capacity !== "number" ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1
  )
    return null;
  return {
    title: title.trim(),
    description: description.trim(),
    venue: venue.trim(),
    startsAt,
    endsAt,
    capacity,
  };
}
function managed(item: Item): ManagedEvent {
  const { status, checkedInCount, version } = item;
  return { ...summary(item), status, checkedInCount, version };
}
export function organizers(
  repo: Repo,
  security: ReturnType<typeof configureAuth>,
  store?: Objects,
) {
  const app = new Hono<Private>();
  const display = (item: Item) => withBanner(managed(item), item.bannerKey, store);
  app.use("*", async (c, next) => {
    if (!security) return fail(c, 503, "AUTH_SETUP", "Organizer sign-in is not configured.");
    if (c.req.method !== "GET" && c.req.header("Origin") !== security.origin)
      return fail(c, 403, "ORIGIN", "Invalid request origin.");
    const session = await security.auth.api.getSession({ headers: c.req.raw.headers });
    if (!session || new Date(session.session.expiresAt).getTime() <= Date.now())
      return fail(c, 401, "SIGN_IN", "Please sign in again.");
    const email = session.user.email.trim().toLowerCase();
    if (!session.user.emailVerified || !security.allowed.has(email))
      return fail(c, 403, "DENIED", "This Google account does not have organizer access.");
    if (new URL(c.req.url).search) return fail(c, 400, "QUERY", "Unexpected query parameters.");
    c.set("email", email);
    c.set("owner", ownerId(email));
    await next();
  });
  app.use("/events/:eventId/*", async (c, next) => {
    const id = c.req.param("eventId");
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return fail(c, 400, "INVALID_ID", "Invalid event ID.");
    const item = await repo.event(id);
    if (!item || item.ownerId !== c.get("owner"))
      return fail(c, 404, "NOT_FOUND", "Event unavailable.");
    c.set("item", item);
    await next();
  });
  app.get("/session", (c) => c.json({ email: c.get("email") }));
  app.get("/events", async (c) =>
    c.json(await Promise.all((await repo.owned(c.get("owner"))).map(display))),
  );
  app.get("/events/:eventId", async (c) => c.json(await display(c.get("item"))));
  const limit = bodyLimit({
    maxSize: 32768,
    onError: (c) => fail(c, 413, "LIMIT", "Request too large."),
  });
  app.on(["POST", "PATCH"], ["/events", "/events/:eventId"], limit, async (c) => {
    const item = c.get("item");
    if ((c.req.method === "POST") === Boolean(item))
      return fail(c, 404, "NOT_FOUND", "Page not found.");
    const data = await jsonBody(c.req.raw);
    const event = fields({ ...item, ...data });
    const validKeys = Object.keys(data).every((k) =>
      [
        "title",
        "description",
        "venue",
        "startsAt",
        "endsAt",
        "capacity",
        ...(item ? ["version", "status"] : []),
      ].includes(k),
    );
    if (!validKeys || !event || !Object.keys(data).length)
      return fail(
        c,
        400,
        "FIELDS",
        "Enter a title, description, venue, positive capacity and a valid date range.",
      );
    if (!item) return c.json(managed(await repo.create(c.get("owner"), event)), 201);
    const status = data.status === undefined ? item.status : data.status;
    if (
      (status !== item.status &&
        !(item.status === "DRAFT" && status === "PUBLISHED") &&
        !(item.status === "PUBLISHED" && status === "CLOSED")) ||
      item.status === "CLOSED"
    )
      return fail(c, 409, "STATUS", "This event cannot be changed to that status.");
    if (event.capacity < item.registeredCount)
      return fail(c, 409, "CAPACITY", "Capacity cannot be lower than existing registrations.");
    if (data.version !== item.version)
      return fail(c, 409, "STALE", "Event changed. Reload before saving.");
    return c.json(
      await display(
        await repo.update(c.get("owner"), item.eventId, { ...event, status }, item.version),
      ),
    );
  });

  app.get("/events/:eventId/registrations", async (c) => {
    const rows = await repo.attendees(c.get("owner"), c.get("item").eventId);
    return c.json(
      rows.map(({ registrationId, attendeeName, email, registeredAt, status, checkedInAt }) => ({
        registrationId,
        attendeeName,
        email,
        registeredAt,
        status,
        checkedInAt,
      })),
    );
  });
  app.post("/events/:eventId/check-ins", limit, async (c) => {
    const body = await jsonBody(c.req.raw);
    const code =
      typeof body.ticketCode === "string"
        ? body.ticketCode.replace(/[\s-]/g, "").toUpperCase()
        : "";
    const ref = typeof body.registrationId === "string" ? body.registrationId : "";
    const owner = c.get("owner"),
      id = c.get("item").eventId;
    if (
      Object.keys(body).length !== 1 ||
      (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(code) &&
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(ref))
    )
      return fail(c, 400, "INVALID_TICKET", "Enter the 26-character ticket code.");
    const result = code ? await repo.checkIn(owner, id, code) : await repo.recover(owner, id, ref);
    if (typeof result !== "string") return c.json(result);
    if (result === "FORBIDDEN") return fail(c, 403, result, "Access denied.");
    if (result === "ALREADY_CHECKED_IN")
      return fail(c, 409, result, "Already checked in. Attendance is unchanged.");
    if (result === "WRONG_EVENT")
      return fail(c, 409, result, "This ticket belongs to a different event.");
    return fail(c, 404, "INVALID_TICKET", "Ticket not found.");
  });
  app.post("/events/:eventId/exports", limit, async (c) => {
    if (!store) return fail(c, 503, "STORAGE", "File storage is unavailable.");
    if ((await c.req.arrayBuffer()).byteLength)
      return fail(c, 400, "BODY", "No export options supported.");
    const id = c.get("item").eventId;
    const rows = await repo.attendees(c.get("owner"), id);
    // Index pages can straddle a registration or admission. Never export partial totals.
    const current = await repo.event(id);
    if (!current || current.ownerId !== c.get("owner"))
      return fail(c, 404, "NOT_FOUND", "Event unavailable.");
    if (
      new Set(rows.map((row) => row.registrationId)).size !== current.registeredCount ||
      rows.length !== current.registeredCount ||
      rows.filter((row) => row.status === "CHECKED_IN").length !== current.checkedInCount
    ) {
      return fail(
        c,
        409,
        "SYNCING",
        "Attendance is still updating. Try exporting again in a moment.",
      );
    }
    return c.json({ url: await store.report(id, rows), count: rows.length });
  });
  app.post(
    "/events/:eventId/banner",
    bodyLimit({
      maxSize: bannerLimit,
      onError: (c) => fail(c, 413, "LIMIT", "Choose a file up to 5 MiB."),
    }),
    async (c) => {
      if (!store) return fail(c, 503, "STORAGE", "File storage is unavailable.");
      const item = c.get("item"),
        type = c.req.header("Content-Type") ?? "";
      if (item.status === "CLOSED")
        return fail(c, 409, "CLOSED", "Closed events cannot be edited.");
      const expected = c.req.header("If-Match");
      if (expected !== undefined && expected !== `"${item.version}"`)
        return fail(c, 409, "STALE", "The event changed. Reload before replacing its banner.");
      const body = await validateImage(Buffer.from(await c.req.arrayBuffer()), type);
      if (!body)
        return fail(c, 400, "IMAGE", "Choose a valid JPEG or PNG up to 5 MiB and 16 megapixels.");
      const key = await store.banner(item.eventId, body, type);
      let updated: Item;
      try {
        updated = await repo.update(c.get("owner"), item.eventId, { bannerKey: key }, item.version);
      } catch (error) {
        // A timed-out write may have committed. Never delete an object still referenced.
        const current = await repo.event(item.eventId);
        if (current?.bannerKey === key && current.ownerId === c.get("owner"))
          return c.json(await display(current));
        if (
          current &&
          current.bannerKey !== key &&
          (error instanceof StaleEvent || error instanceof ConditionalCheckFailedException)
        )
          await store.remove(key);
        throw error;
      }
      return c.json(await display(updated));
    },
  );
  app.onError((e, c) => {
    if (e instanceof StaleEvent || e instanceof ConditionalCheckFailedException)
      return fail(c, 409, "STALE", "Event changed. Reload before saving.");
    return fail(c, 500, "SERVER_ERROR", "Unable to complete the request. Please try again.");
  });
  return app;
}
async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "")) return {};
  const data = await req.json().catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}
