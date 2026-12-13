import { serve } from "@hono/node-server";
import { app } from "./app.js";
serve({
  fetch: app.fetch,
  port: Number(process.env.PORT ?? 4000),
  hostname: process.env.EVENTLY_STORAGE === "aws" ? "0.0.0.0" : "127.0.0.1",
});
