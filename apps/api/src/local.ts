import { initLocal } from "./db.js";
import { repository } from "./repository.js";
const db = await initLocal();
const repo = repository(db);
for (const [eventId, title, venue, description, capacity, hour] of [
  [
    "clay",
    "Clay & coffee",
    "Kedai Studio, Bangsar",
    "Shape a stoneware cup by hand over coffee. Clay, tools and firing are included. Beginners are welcome.",
    16,
    2,
  ],
  [
    "jazz",
    "Jazz after dark",
    "The Loft, Bukit Bintang",
    "An intimate trio set featuring piano, upright bass and drums. Doors open half an hour before the first set.",
    60,
    12,
  ],
  [
    "walk",
    "City photo walk",
    "Central Market, Kuala Lumpur",
    "Explore street photography around Petaling Street. Bring a camera or phone and comfortable shoes.",
    24,
    1,
  ],
] as const) {
  if (await repo.event(eventId)) continue;
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + { clay: 7, jazz: 10, walk: 14 }[eventId]);
  date.setUTCHours(hour, 0, 0, 0);
  await repo.create(
    "demo",
    {
      title,
      venue,
      description,
      capacity,
      startsAt: date.toISOString(),
      endsAt: new Date(+date + 7200000).toISOString(),
    },
    eventId,
  );
  await repo.update("demo", eventId, { status: "PUBLISHED" });
}
db.destroy();
