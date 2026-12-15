import type { PublicEvent } from "@evently/shared";

const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, "");
// RFC 5545 text escaping, so a comma or newline in a title cannot break the file.
const text = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Downloads one event as an .ics file that any calendar app opens. Nothing leaves the browser. */
export function addToCalendar(
  event: Pick<PublicEvent, "eventId" | "title" | "venue" | "startsAt" | "endsAt"> & {
    description?: string;
  },
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Evently//EN",
    "BEGIN:VEVENT",
    `UID:${event.eventId}@evently`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(event.endsAt)}`,
    `SUMMARY:${text(event.title)}`,
    `LOCATION:${text(event.venue)}`,
    ...(event.description ? [`DESCRIPTION:${text(event.description.slice(0, 500))}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.title.replace(/[^\w-]+/g, "-").slice(0, 40) || "event"}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
