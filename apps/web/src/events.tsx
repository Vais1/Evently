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
const clock = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kuala_Lumpur",
});
// The server and browser may use different ICU punctuation for formatRange.
export function eventTime({ startsAt, endsAt }: Pick<PublicEvent, "startsAt" | "endsAt">) {
  const parts = (value: string) => {
    const p = Object.fromEntries(
      clock.formatToParts(new Date(value)).map(({ type, value }) => [type, value]),
    );
    return {
      day: `${p.weekday}, ${p.day} ${p.month} ${p.year}`,
      time: `${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase()}`,
    };
  };
  const start = parts(startsAt),
    end = parts(endsAt);
  return `${start.day} · ${start.time} – ${start.day === end.day ? "" : `${end.day} · `}${end.time} MYT`;
}
export function Metadata({
  event: e,
}: {
  event: Pick<PublicEvent, "startsAt" | "endsAt" | "venue">;
}) {
  return (
    <div className="meta">
      <span>
        <IconCalendarEvent aria-hidden />
        <time dateTime={e.startsAt}>{eventTime(e)}</time>
      </span>
      <span>
        <IconMapPin aria-hidden />
        {e.venue}
      </span>
    </div>
  );
}
export function Banner({ event: e, lazy = false }: { event: PublicEvent; lazy?: boolean }) {
  return (
    <img
      className="banner"
      width={600}
      height={330}
      decoding="async"
      loading={lazy ? "lazy" : "eager"}
      onError={(ev) => {
        if (!ev.currentTarget.src.endsWith("/event.svg")) ev.currentTarget.src = "/event.svg";
      }}
      alt=""
      src={
        e.bannerUrl ?? `/${["clay", "jazz", "walk"].includes(e.eventId) ? e.eventId : "event"}.svg`
      }
    />
  );
}
export function Availability({ event: e }: { event: PublicEvent }) {
  const n = Math.max(0, e.capacity - e.registeredCount);
  return (
    <span className={n ? "available" : "full"}>
      {n ? `${n} ${n === 1 ? "spot" : "spots"} left` : "Event full"}
    </span>
  );
}
