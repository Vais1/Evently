import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { proxy } from "hono/proxy";
import start from "./dist/server/server.js";

const app = new Hono();
app.use("*", async (c, next) => {
  const requestId = crypto.randomUUID();
  c.header("X-Request-Id", requestId);
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Permissions-Policy", "camera=(self), microphone=()");
  if (!c.req.path.startsWith("/assets/")) c.header("Cache-Control", "no-store");
  await next();
  if (!c.req.path.startsWith("/assets/"))
    console.info(
      JSON.stringify({
        requestId,
        status: c.res.status,
        method: c.req.method,
        category: c.res.status >= 500 ? "server" : c.res.status >= 400 ? "request" : "ok",
      }),
    );
});
app.onError((_, c) => c.text("Service unavailable", 500));
const deployed = process.env.NODE_ENV === "production";
// The production ALB handles this split before requests reach Node.
if (!deployed)
  app.all("/api/*", (c) =>
    proxy(
      (process.env.API_ORIGIN ?? "http://127.0.0.1:4000") +
        new URL(c.req.url).pathname +
        new URL(c.req.url).search,
      { raw: c.req.raw, redirect: "manual" },
    ),
  );
app.use(
  "*",
  serveStatic({
    root: "./dist/client",
    onFound: (_, c) => {
      if (c.req.path.startsWith("/assets/"))
        c.header("Cache-Control", "public,max-age=31536000,immutable");
    },
  }),
);
app.all("*", (c) => start.fetch(c.req.raw));
serve({
  fetch: app.fetch,
  hostname: deployed ? "0.0.0.0" : "127.0.0.1",
  port: Number(process.env.PORT ?? 3000),
});
