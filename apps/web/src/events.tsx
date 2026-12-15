import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { Spinner } from "panelui-web/spinner";
import type { PublicEvent } from "@evently/shared";
import IconShare3Filled from "@tabler/icons-react/icons/IconShare3Filled";
import { useState } from "react";
import { addToCalendar } from "./calendar";
import { usePhase } from "./when";
import IconCalendarEventFilled from "@tabler/icons-react/icons/IconCalendarEventFilled";
import IconMapPinFilled from "@tabler/icons-react/icons/IconMapPinFilled";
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
  return (
    <div className="flex items-center gap-3 py-16 text-muted-foreground">
      <Spinner label="Loading events" />
      Loading events…
    </div>
  );
}
export function Failure() {
  return (
    <div role="alert" className="grid justify-items-center gap-4 py-16 text-center">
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
    <div className="grid gap-1.5 text-sm text-muted-foreground">
      <span className="flex min-w-0 items-start gap-2">
        <IconCalendarEventFilled aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <time dateTime={e.startsAt}>{eventTime(e)}</time>
      </span>
      <span className="flex min-w-0 items-start gap-2">
        <IconMapPinFilled aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        {e.venue}
      </span>
    </div>
  );
}
export function Banner({
  event: e,
  lazy = false,
  className = "",
  transition,
}: {
  event: PublicEvent;
  lazy?: boolean;
  className?: string;
  /** Shares one name between pages so the picture glides from the list to the detail. */
  transition?: string;
}) {
  return (
    <img
      className={`block aspect-[20/11] w-full bg-muted object-cover ${className}`}
      width={600}
      height={330}
      decoding="async"
      loading={lazy ? "lazy" : "eager"}
      onError={(ev) => {
        if (!ev.currentTarget.src.endsWith("/event.svg")) ev.currentTarget.src = "/event.svg";
      }}
      alt=""
      style={transition ? { viewTransitionName: transition } : undefined}
      src={
        e.bannerUrl ?? `/${["clay", "jazz", "walk"].includes(e.eventId) ? e.eventId : "event"}.svg`
      }
    />
  );
}
export function Availability({ event: e }: { event: PublicEvent }) {
  const n = Math.max(0, e.capacity - e.registeredCount);
  return (
    <Badge variant={n ? "success" : "destructive"} dot>
      {n ? `${n} ${n === 1 ? "spot" : "spots"} left` : "Event full"}
    </Badge>
  );
}

/** Where the event sits in time, set over its picture. Live events pulse. Nothing shows for far-off dates. */
export function WhenBadge({
  event,
  className = "",
}: {
  event: Pick<PublicEvent, "startsAt" | "endsAt">;
  className?: string;
}) {
  const phase = usePhase(event);
  if (!phase) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur ${className}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${phase.live ? "pulse bg-success" : phase.soon ? "bg-primary" : "bg-muted-foreground"}`}
      />
      {phase.label}
    </span>
  );
}

/** The two things a guest does next with an event they want to attend. */
export function EventActions({
  event,
}: {
  event: Pick<PublicEvent, "eventId" | "title" | "venue" | "startsAt" | "endsAt"> & {
    description?: string;
  };
}) {
  const [shared, setShared] = useState("Share");
  return (
    <div className="flex flex-wrap gap-3 print:hidden">
      <Button variant="outline" onClick={() => addToCalendar(event)}>
        <IconCalendarEventFilled aria-hidden />
        Add to calendar
      </Button>
      <Button
        variant="outline"
        onClick={async () => {
          const url = `${location.origin}/events/${event.eventId}`;
          try {
            if (navigator.share) await navigator.share({ title: event.title, url });
            else {
              await navigator.clipboard.writeText(url);
              setShared("Link copied");
            }
          } catch {
            // A dismissed share sheet is not an error.
          }
        }}
      >
        <IconShare3Filled aria-hidden />
        <span role="status">{shared}</span>
      </Button>
    </div>
  );
}
