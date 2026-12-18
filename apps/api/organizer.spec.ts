import { test, expect } from "@playwright/test";
import { serve } from "@hono/node-server";
import { createServer } from "node:http";
import { once } from "node:events";
import { S3Client } from "@aws-sdk/client-s3";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { objects } from "./src/storage";
import { repository } from "./src/repository";
import { initLocal } from "./src/db";
import { createApp } from "./src/app";
import { security, origin, simulateGoogle } from "./tests/session";
import sharp from "sharp";

test("organizer lifecycle with Google and S3 boundaries isolated", async ({ page, context }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  context.on("page", (p) => p.on("pageerror", (err) => errors.push(err.name)));
  page.on("pageerror", (err) => errors.push(err.name));
  const table = `Browser${crypto.randomUUID()}`;
  const db = await initLocal(table);
  const files = new Map<string, Buffer>();
  const signed = new Set<string>();
  const s3 = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const key = url.pathname;
    if (
      req.method === "GET" &&
      url.searchParams.has("X-Amz-Signature") &&
      url.searchParams.get("X-Amz-Expires") === "300"
    )
      signed.add(key.split("/")[2]);
    if (req.method === "PUT") {
      const chunks = [];
      for await (const data of req) chunks.push(data);
      files.set(key, Buffer.concat(chunks));
      res.end();
    } else {
      res.setHeader("Content-Type", key.endsWith(".csv") ? "text/csv" : "image/png");
      if (key.endsWith(".csv"))
        res.setHeader("Content-Disposition", 'attachment; filename="attendance.csv"');
      res.end(files.get(key));
    }
  });
  s3.listen(0, "127.0.0.1");
  await once(s3, "listening");
  const addr = s3.address();
  if (!addr || typeof addr === "string") throw new Error("Missing local S3 port");
  const client = new S3Client({
    endpoint: `http://127.0.0.1:${addr.port}`,
    forcePathStyle: true,
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
    region: "us-east-1",
  });
  const service = security(),
    repo = repository(db, table);
  const api = createApp(repo, service, objects(client, "test-bucket"));
  const server = serve({ fetch: api.fetch, hostname: "127.0.0.1", port: 4100 });
  try {
    await page.setViewportSize({ width: 390, height: 850 });
    await page.goto("/organizer");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(button("Continue with Google")).toBeVisible();
    await simulateGoogle(service, "owner@example.org");
    let callbackMatches = false;
    await page.route("https://accounts.google.com/**", async (route) => {
      callbackMatches =
        new URL(route.request().url()).searchParams.get("redirect_uri") ===
        `${origin}/api/auth/callback/google`;
      const state = new URL(route.request().url()).searchParams.get("state");
      if (!state || !callbackMatches) {
        await route.abort();
        return;
      }
      const callback = new URL("/api/auth/callback/google", origin);
      callback.searchParams.set("state", state);
      callback.searchParams.set("code", "test");
      await route.fulfill({ status: 302, headers: { Location: callback.href } });
    });
    await button("Continue with Google").click();
    await expect(button("Create event")).toBeVisible();
    expect(callbackMatches).toBe(true);
    for (const width of [320, 768, 1100, 390]) {
      await page.setViewportSize({ width, height: 850 });
      await expect(button("Create event")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await button("Create event").click();
    await page.getByLabel("Event title").fill("Night market");
    await page.getByLabel("Description").fill("An evening of food");
    await page.getByLabel("Venue").fill("Town hall");
    await button("Save draft").click();
    await expect(page.getByText("Choose when it starts.")).toBeVisible();
    // Capacity cannot be left empty: it starts at 50 and the stepper clamps to its limits.
    const capacity = page.getByRole("spinbutton", { name: "Capacity" });
    await expect(capacity).toHaveAttribute("aria-valuenow", "50");
    // The pickers are PanelUI components, not the browser's: next month, the 15th, then a typed time.
    await page.getByRole("button", { name: /^Start date/ }).click();
    await page.getByRole("button", { name: "Next month" }).click();
    await page.getByRole("button", { name: /^[A-Z][a-z]{2},? 15 / }).click();
    await page.getByRole("textbox", { name: "Start time" }).fill("6:00 PM");
    await page.getByRole("textbox", { name: "End time" }).fill("9:00 PM");
    await page.getByRole("button", { name: "Increase Capacity" }).click();
    await expect(capacity).toHaveAttribute("aria-valuenow", "51");
    await capacity.fill("12");
    await expect(capacity).toHaveAttribute("aria-valuenow", "12");
    await button("Save draft").click();
    await expect(button("Publish event")).toBeVisible();
    await page.getByLabel("Venue").fill("River hall");
    // Edits survive moving between tabs, and leaving the event asks first.
    await page.getByRole("tab", { name: /Attendees/ }).click();
    await page.getByRole("tab", { name: "Details" }).click();
    await expect(page.getByLabel("Venue")).toHaveValue("River hall");
    await page.getByRole("link", { name: "My events" }).click();
    const discard = page.getByRole("alertdialog");
    await expect(discard).toContainText("Discard unsaved changes?");
    await discard.getByRole("button", { name: "Keep editing" }).click();
    await expect(page.getByLabel("Venue")).toHaveValue("River hall");
    await button("Save changes").click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    // The dropzone checks type and size in the browser. The server still checks the bytes.
    const picker = page.locator("input[type=file]");
    await picker.setInputFiles({
      name: "huge.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(5242881),
    });
    await expect(page.locator("span[title*='larger than']")).toBeVisible();
    await picker.setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("bad"),
    });
    await expect(page.locator("span[title*='valid JPEG']")).toBeVisible();
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "blue" } })
      .png()
      .toBuffer();
    await picker.setInputFiles({ name: "valid.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("img", { name: "Current event banner" })).toBeVisible();
    await button("Publish event").click();
    await expect(page.getByText("Event published.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const item = (await repo.published())[0];
    expect(item.venue).toBe("River hall");
    const attendee = await context.newPage();
    await attendee.goto(`/events/${item.eventId}`);
    await attendee.getByLabel("Full name").fill("=Guest");
    await attendee.getByLabel("Email address").fill("a@example.org");
    await attendee.getByRole("button", { name: "Register", exact: true }).click();
    await expect(attendee.getByRole("heading", { name: /registered/ })).toBeVisible();
    const guest = { ticketCode: await attendee.locator("code").innerText() };
    const svg = await attendee
      .locator("svg:has(title)")
      .evaluate((node) => new XMLSerializer().serializeToString(node));
    await attendee.close();
    const manual = await repo.register(item.eventId, {
      name: "Manual guest",
      email: "m@example.org",
    });
    if (typeof manual === "string") throw new Error(manual);
    await repo.register(item.eventId, { name: "Lost ticket", email: "b@example.org" });
    await page.getByRole("tab", { name: "Check-in" }).click();
    await button("Start camera").click();
    await expect(page.getByRole("alert")).toContainText("Camera unavailable", { timeout: 12000 });
    await page.evaluate(async (svg) => {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode();
      const video = document.createElement("canvas");
      video.width = video.height = 480;
      const ctx = video.getContext("2d");
      if (!ctx) throw new Error("Missing canvas");
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = video.captureStream(10);
        const timer = setInterval(() => {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, 480, 480);
          if (document.body.dataset.scan) ctx.drawImage(img, 110, 110, 260, 260);
          if (!stream.active) clearInterval(timer);
        }, 100);
        return stream;
      };
    }, svg);
    await button("Start camera").click();
    await page.route(
      "**/check-ins",
      async (route) => {
        await page.evaluate(() => {
          document.body.dataset.scan = "yes";
        });
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue();
      },
      { times: 1 },
    );
    await page.getByLabel("Ticket code").fill("00000000000000000000000000");
    await button("Check in").click();
    await expect(page.getByText("Checked in successfully.")).toBeVisible({ timeout: 9000 });
    await page.getByLabel("Ticket code").fill(guest.ticketCode);
    await button("Check in").click();
    await expect(page.getByRole("alert")).toContainText("Already checked in");
    await page.getByLabel("Ticket code").fill(
      manual.ticketCode
        .toLowerCase()
        .match(/.{1,4}/g)
        ?.join("-") ?? "",
    );
    await button("Check in").click();
    await expect(page.getByRole("status").filter({ hasText: "Manual guest" })).toBeVisible();
    await page.getByRole("tab", { name: /Attendees/ }).click();
    await button("Refresh").click();
    await expect(page.getByRole("group", { name: "Checked in" })).toContainText("2");
    await page.route(
      "**/events/*/registrations",
      async (route) => {
        const response = await route.fetch();
        const rows = await response.json();
        await route.fulfill({
          json: rows.map((row: object) => ({
            ...row,
            status: "REGISTERED",
            checkedInAt: undefined,
          })),
        });
      },
      { times: 1 },
    );
    await page.route(
      "**/events/*",
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({ json: { ...(await response.json()), checkedInCount: 0 } });
      },
      { times: 1 },
    );
    await button("Refresh").click();
    await expect(button("Refresh")).toBeEnabled();
    await expect(page.getByRole("group", { name: "Checked in" })).toContainText("2");
    await page.getByRole("button", { name: /^Waiting/ }).click();
    await expect(page.getByText("Manual guest", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Lost ticket", { exact: true })).toBeVisible();
    await page.getByLabel("Find a guest").fill("b@example");
    await button("Verify and check in").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Check in" }).click();
    await expect(page.getByRole("group", { name: "Checked in" })).toContainText("3");
    const download = page.waitForEvent("download");
    await button("Export CSV").click();
    await download;
    expect([...signed].sort()).toEqual(["banners", "exports"]);
    expect(
      [...files.entries()].some(
        ([key, data]) =>
          key.includes("/exports/") &&
          data.toString().includes("'=Guest") &&
          !data.toString().includes(guest.ticketCode),
      ),
    ).toBe(true);
    await page.getByRole("tab", { name: "Details" }).click();
    await button("Close registration").click();
    // The question ignores a press in its first 280 ms so a double click cannot confirm it. Press again until it takes.
    await expect(async () => {
      await page
        .getByRole("group", { name: "Close for good?" })
        .getByRole("button", { name: "Close", exact: true })
        .click({ timeout: 1000 });
      await expect(page.getByText("Registration closed.")).toBeVisible({ timeout: 1500 });
    }).toPass();
    await expect(page.getByText("Registration closed.")).toBeVisible();
    // A duplicate keeps the venue and capacity, asks for new dates, and warns before it is thrown away.
    await page.getByRole("link", { name: "Duplicate" }).click();
    await expect(page.getByText("Copied from Night market. Choose new dates.")).toBeVisible();
    await expect(page.getByLabel("Event title")).toHaveValue("Copy of Night market");
    await expect(page.getByLabel("Venue")).toHaveValue("River hall");
    await expect(page.getByRole("button", { name: /^Start date/ })).toContainText("Pick a date");
    await page.getByRole("link", { name: "My events" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();
    await page.getByRole("button", { name: /^Closed/ }).click();
    await expect(page.getByRole("heading", { name: "Night market" })).toBeVisible();
    await page.getByRole("link", { name: "Check-in" }).click();
    await page.getByRole("tab", { name: /Attendees/ }).click();
    await expect(page.getByText("Manual guest", { exact: true })).toBeVisible();
    service.allowed.clear();
    await button("Refresh").click();
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await expect(page.getByText("Manual guest", { exact: true })).toHaveCount(0);
    await button("Sign out").click();
    await expect(button("Continue with Google")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    server.close();
    s3.close();
    client.destroy();
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  }
});
