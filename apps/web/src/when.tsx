import { useEffect, useState } from "react";
import type { PublicEvent } from "@evently/shared";

type Span = Pick<PublicEvent, "startsAt" | "endsAt">;
const DAY = 86400000;
// Whole days between two instants on the Malaysia calendar, which is the one every event time is written in.
const myDay = (ms: number) => Math.floor((ms + 8 * 3600000) / DAY);

/** Where an event is in time: live, soon, or ended. Null when the date alone says enough. */
export function phase(event: Span, now: number) {
  const start = Date.parse(event.startsAt);
  const end = Date.parse(event.endsAt);
  if (now >= end) return { label: "Ended", live: false, soon: false };
  if (now >= start) return { label: "Live now", live: true, soon: true };
  const days = myDay(start) - myDay(now);
  if (days === 0) return { label: "Today", live: false, soon: true };
  if (days === 1) return { label: "Tomorrow", live: false, soon: true };
  if (days < 7) return { label: `In ${days} days`, live: false, soon: false };
  return null;
}

/** The clock, read after the first render so the server and browser markup always agree. */
export function useNow(every = 60000) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

export function usePhase(event: Span) {
  const now = useNow();
  return now === undefined ? null : phase(event, now);
}
