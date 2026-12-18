import { storage, withBanner } from "./storage.js";
import { configureAuth } from "./auth.js";
import { organizers } from "./organizer.js";
import { fail, type Env } from "./errors.js";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { validate, type Health } from "@evently/shared";
import { database } from "./db.js";
import { ended, repository, summary } from "./repository.js";
const conflicts = {
  EVENT_CLOSED: "Registration is closed for this event.",
  EVENT_FULL: "This event has reached capacity.",
  DUPLICATE_EMAIL:
    "This email is already registered. If you lost your ticket, contact the organizer.",
  CONFLICT: "Event details changed. Refresh the page to try again.",
};
export function createApp(
  repo = repository(database()),
  security = configureAuth(),
  store = storage(),
) {
  const app = new Hono<Env>();
  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    c.header("Cache-Control", "no-store");
    c.header("Referrer-Policy", "no-referrer");
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Request-Id", requestId);
    await next();
    console.info(
      JSON.stringify({
        requestId,
        method: c.req.method,
        status: c.res.status,
        category: c.res.status >= 500 ? "server" : c.res.status >= 400 ? "request" : "ok",
      }),
    );
  });
  app.onError((_, c) =>
    fail(c, 500, "SERVER_ERROR", "Unable to complete the request. Please try again."),
  );
  app.notFound((c) => fail(c, 404, "NOT_FOUND", "Page not found."));
  app.on(["POST", "GET"], ["/api/auth/*"], async (c) => {
    if (!security) return fail(c, 503, "AUTH_SETUP", "Organizer sign-in is not configured.");
    if (
      ![
        "/api/auth/sign-in/social",
        "/api/auth/callback/google",
        "/api/auth/sign-out",
        "/api/auth/get-session",
        "/api/auth/error",
      ].includes(c.req.path)
    )
      return fail(c, 404, "NOT_FOUND", "Page not found.");
    return security.auth.handler(c.req.raw);
  });
  app.route("/api/organizer", organizers(repo, security, store));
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
  app.get("/api/events", async (c) =>
    c.json(
      await Promise.all(
        (await repo.published()).map((item) => withBanner(summary(item), item.bannerKey, store)),
      ),
    ),
  );
  app.get("/api/events/:eventId", async (c) => {
    const item = await repo.event(c.req.param("eventId"));
    if (item?.status !== "PUBLISHED" || ended(item))
      return fail(c, 404, "UNAVAILABLE", "Registration is closed or this event is unavailable.");
    return c.json(await withBanner(summary(item), item.bannerKey, store));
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
      const retryKey = c.req.header("Idempotency-Key");
      if (retryKey !== undefined && !/^[a-f0-9]{64}$/.test(retryKey))
        return fail(c, 400, "INVALID_KEY", "Invalid registration key.");
      const result = await repo.register(c.req.param("eventId"), guest, retryKey);
      if (typeof result === "string") return fail(c, 409, result, conflicts[result]);
      return c.json(result, 201);
    },
  );
  return app;
}
export const app = createApp();
