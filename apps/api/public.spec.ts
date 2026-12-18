import { readFile } from "node:fs/promises";
import jsQR from "jsqr";
import { test, expect } from "@playwright/test";
import { serve } from "@hono/node-server";
import { DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { repository } from "./src/repository";
import { initLocal } from "./src/db";
import { createApp } from "./src/app";
test("guest journey on a narrow screen", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));
  const table = `E2E${crypto.randomUUID()}`;
  const db = await initLocal(table);
  const repo = repository(db, table);
  const server = serve({ fetch: createApp(repo).fetch, hostname: "127.0.0.1", port: 4100 });
  try {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await expect(page.getByText(/No events/)).toBeVisible();
    const { eventId } = await repo.create("demo", {
      title: "Jazz night",
      venue: "Hall",
      description: "Live music",
      capacity: 2,
      startsAt: "2030-01-01T12:00:00.000Z",
      endsAt: "2030-01-01T14:00:00.000Z",
    });
    await repo.update("demo", eventId, { status: "PUBLISHED" });
    await page.reload();
    await page.getByLabel("Search events or venues").fill("missing");
    await expect(page.getByText("No matching events")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByLabel("Search events or venues").fill("Hall");
    await page.getByRole("link", { name: /Jazz night/ }).click();
    await expect(page.getByRole("meter")).toBeVisible();
    await expect(page.getByRole("meter")).toHaveAttribute("aria-valuetext", "2 of 2");
    for (const width of [390, 768, 1024, 1440, 360]) {
      await page.setViewportSize({ width, height: 780 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    const submit = page.getByRole("button", { name: "Register", exact: true });
    await submit.click();
    await expect(page.getByLabel("Full name")).toBeFocused();
    await expect(page.getByLabel("Email address")).toHaveAttribute("aria-invalid", "true");
    async function fill() {
      await page.getByLabel("Full name").fill("Test Guest");
      await page.getByLabel("Email address").fill("guest@example.org");
      await submit.click();
    }
    await page.route(
      "**/registrations",
      async (route) => {
        const committed = await route.fetch();
        expect(committed.status()).toBe(201);
        await route.abort();
      },
      { times: 1 },
    );
    await fill();
    await expect(page.getByText(/could not confirm registration/i)).toBeVisible();
    await page.reload();
    const issued = page.waitForResponse(
      (response) => response.status() === 201 && response.url().endsWith("/registrations"),
    );
    await fill();
    await expect(page.getByRole("heading", { name: /registered/ })).toBeVisible();
    const code = await page.locator("code").textContent();
    expect((await (await issued).json()).ticketCode === code).toBe(true);
    expect(Boolean(code && code.length === 26 && !page.url().includes(code))).toBe(true);
    const pixels = await page.locator("svg:has(title)").evaluate(async (svg) => {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, 0, 0, 256, 256);
      return Array.from(ctx.getImageData(0, 0, 256, 256).data);
    });
    expect(jsQR(new Uint8ClampedArray(pixels), 256, 256)?.data === code).toBe(true);
    const saving = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save ticket", exact: true }).click();
    const saved = await saving;
    const { default: sharp } = await import("sharp");
    const png = await sharp(await saved.path())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(
      jsQR(new Uint8ClampedArray(png.data), png.info.width, png.info.height)?.data === code,
    ).toBe(true);
    const calendar = page.waitForEvent("download");
    await page.getByRole("button", { name: "Add to calendar" }).click();
    const ics = await readFile(await (await calendar).path(), "utf8");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:");
    expect(ics).not.toContain(code ?? "unreachable");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("code")).toBeVisible();
    await expect(page.getByRole("button", { name: /Print/ })).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.reload();
    await expect(page.locator("code")).toHaveCount(0);
    await fill();
    await expect(page.getByText(/already registered/).first()).toBeAttached();
    await repo.register(eventId, { name: "Last", email: "last@example.org" });
    await page.getByLabel("Email address").fill("next@example.org");
    await submit.click();
    await expect(page.getByRole("alert")).toContainText("capacity");
    await page.reload();
    await expect(page.getByText("Event full")).toBeVisible();
    await expect(submit).toHaveCount(0);
    await page.goto("/");
    await page.getByRole("checkbox", { name: "Open spots only" }).check();
    await expect(page.getByText("No matching events")).toBeVisible();
    await page.goto(`/events/${eventId}`);
    await repo.update("demo", eventId, { status: "CLOSED" });
    await page.reload();
    await expect(page.getByText(/Registration is closed/)).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    server.close();
    await db.send(new DeleteTableCommand({ TableName: table }));
    db.destroy();
  }
});
