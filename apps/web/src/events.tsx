import { Button } from "@evently/ui";
import type { PublicEvent } from "@evently/shared";
import IconCalendarEvent from "@tabler/icons-react/icons/IconCalendarEvent";
import IconMapPin from "@tabler/icons-react/icons/IconMapPin";
export async function read<T>(path: string): Promise<T | null> {
  const response = await fetch(
    `${import.meta.env.SSR ? (process.env.API_ORIGIN ?? "http://127.0.0.1:4000") : ""}/api/events${path}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (response.status === 404 && path) return null;
  if (!response.ok) throw new Error("Unavailable");
  return response.json();
}
export function Pending() {
  return <p role="status">Loading events…</p>;
}
export function Failure() {
  return (
    <div role="alert">
      <h1>Events unavailable</h1>
      <Button onClick={() => location.reload()}>Try again</Button>
    </div>
  );
}
const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kuala_Lumpur",
});
export function Metadata({
  event: e,
}: {
  event: Pick<PublicEvent, "startsAt" | "endsAt" | "venue">;
}) {
  return (
    <div className="meta">
      <span>
        <IconCalendarEvent aria-hidden />
        {when.formatRange(new Date(e.startsAt), new Date(e.endsAt))} MYT
      </span>
      <span>
        <IconMapPin aria-hidden />
        {e.venue}
      </span>
    </div>
  );
}
export function Banner({ event: e }: { event: PublicEvent }) {
  return (
    <img
      className="banner"
      alt=""
      src={
        e.bannerUrl ?? `/${["clay", "jazz", "walk"].includes(e.eventId) ? e.eventId : "event"}.svg`
      }
    />
  );
}
export function Availability({ event: e }: { event: PublicEvent }) {
  const n = e.capacity - e.registeredCount;
  return (
    <span className={n ? "available" : "full"}>
      {n ? `${n} ${n === 1 ? "spot" : "spots"} left` : "Event full"}
    </span>
  );
}
