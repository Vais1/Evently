import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { validate, type Health, type ApiError } from "@evently/shared";
import { database } from "./db.js";
import { repository, summary } from "./repository.js";
const conflicts = {
  EVENT_CLOSED: "Registration is closed for this event.",
  EVENT_FULL: "This event has reached capacity.",
  DUPLICATE_EMAIL:
    "This email is already registered. If you lost your ticket, contact the organizer.",
  CONFLICT: "Event details changed. Refresh the page to try again.",
};
type Env = { Variables: { requestId: string } };
function fail(c: Context<Env>, status: 400 | 404 | 409 | 413 | 500, code: string, message: string) {
  return c.json(
    { error: { code, message, requestId: c.get("requestId") } } satisfies ApiError,
    status,
  );
}
export function createApp(repo = repository(database())) {
  const app = new Hono<Env>();
  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    c.header("Cache-Control", "no-store");
    c.header("X-Request-Id", requestId);
    await next();
    console.info(JSON.stringify({ requestId, method: c.req.method, status: c.res.status }));
  });
  app.onError((_, c) =>
    fail(c, 500, "SERVER_ERROR", "Unable to complete the request. Please try again."),
  );
  app.notFound((c) => fail(c, 404, "NOT_FOUND", "Page not found."));
  app.get("/api/health", (c) => c.json({ ok: true } satisfies Health));
  app.use("/api/events/*", async (c, next) => {
    if (new URL(c.req.url).search)
      return fail(c, 400, "INVALID_QUERY", "Unexpected query parameters.");
    return next();
  });
  app.use("/api/events/:eventId/*", async (c, next) => {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(c.req.param("eventId")))
      return fail(c, 400, "INVALID_ID", "Invalid event ID.");
    return next();
  });
  app.get("/api/events", async (c) => c.json((await repo.published()).map(summary)));
  app.get("/api/events/:eventId", async (c) => {
    const item = await repo.event(c.req.param("eventId"));
    if (item?.status !== "PUBLISHED")
      return fail(c, 404, "UNAVAILABLE", "Registration is closed or this event is unavailable.");
    return c.json(summary(item));
  });
  app.post(
    "/api/events/:eventId/registrations",
    bodyLimit({ maxSize: 4096, onError: (c) => fail(c, 413, "TOO_LARGE", "Request too large.") }),
    async (c) => {
      const body = /^application\/json(?:;|$)/i.test(c.req.header("content-type") ?? "")
        ? await c.req.json<Record<string, unknown>>().catch(() => null)
        : null;
      if (
        typeof body?.name !== "string" ||
        typeof body.email !== "string" ||
        Object.keys(body).length !== 2
      )
        return fail(c, 400, "INVALID_BODY", "Provide only your name and email.");
      const guest = { name: body.name, email: body.email };
      const errors = validate(guest);
      if (errors.name || errors.email)
        return fail(c, 400, "INVALID_GUEST", errors.name ?? errors.email ?? "Invalid details.");
      const result = await repo.register(c.req.param("eventId"), guest);
      if (typeof result === "string") return fail(c, 409, result, conflicts[result]);
      return c.json(result, 201);
    },
  );
  return app;
}
export const app = createApp();
