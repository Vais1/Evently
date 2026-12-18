import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Badge } from "panelui-web/badge";
import { RollingNumber } from "panelui-web/rolling-number";
import { Stat } from "panelui-web/stat";
import type { ManagedEvent } from "@evently/shared";
import IconCaretLeftFilled from "@tabler/icons-react/icons/IconCaretLeftFilled";
import { CopyButton } from "./arc/copy-button/copy-button";
import { Meter } from "./fields";
import { usePhase } from "./when";

/** What the organizer already saw this visit, so moving between pages shows content at once and refreshes behind it. */
export const cache = { email: "", list: undefined as ManagedEvent[] | undefined };
const events = new Map<string, ManagedEvent>();
export const remembered = (id: string) => events.get(id);
export function remember(item: ManagedEvent) {
  const old = remembered(item.eventId);
  const latest = old
    ? {
        ...(old.version > item.version ? old : item),
        registeredCount: Math.max(old.registeredCount, item.registeredCount, item.checkedInCount),
        checkedInCount: Math.max(old.checkedInCount, item.checkedInCount),
      }
    : item;
  events.set(item.eventId, latest);
  return latest;
}
export function forget() {
  cache.email = "";
  cache.list = undefined;
  events.clear();
}

export const ended = (item: ManagedEvent) => Date.parse(item.endsAt) <= Date.now();

const states = {
  PUBLISHED: ["success", "Published"],
  DRAFT: ["warning", "Draft"],
  CLOSED: ["secondary", "Closed"],
} as const;
export function StatusBadge({ item }: { item: ManagedEvent }) {
  const phase = usePhase(item);
  if (item.status === "PUBLISHED" && phase?.live)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
        <span aria-hidden className="pulse size-1.5 rounded-full bg-success" />
        Live now
      </span>
    );
  const [variant, label] =
    item.status === "PUBLISHED" && ended(item)
      ? (["secondary", "Ended"] as const)
      : states[item.status];
  return (
    <Badge variant={variant} dot>
      {label}
    </Badge>
  );
}

export function BackLink({ label = "My events" }: { label?: string }) {
  return (
    <Link
      to="/organizer"
      search={{}}
      className="-ms-2 mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
    >
      <IconCaretLeftFilled aria-hidden className="size-4" />
      {label}
    </Link>
  );
}

/** Reservation progress for a list row: the figure first, the bar as support. */
export function Capacity({ item }: { item: ManagedEvent }) {
  return (
    <div className="grid gap-1.5 text-sm tabular-nums">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">
          {item.registeredCount} <span className="text-muted-foreground">of {item.capacity}</span>
        </span>
        <span className="text-muted-foreground">{item.checkedInCount} checked in</span>
      </div>
      <Meter label="Spots reserved" value={item.registeredCount} max={item.capacity} />
    </div>
  );
}

/** The three numbers an organizer watches on the day, read at a glance. They roll when a check-in lands. */
export function EventStats({ item }: { item: ManagedEvent }) {
  const left = Math.max(0, item.capacity - item.registeredCount);
  const cell = "min-w-0 px-4 py-3 first:ps-0 max-sm:px-3 max-sm:first:ps-0 max-[360px]:px-2";
  return (
    <div className="grid grid-cols-3 divide-x border-y py-1">
      <Stat role="group" aria-label="Registered" className={cell}>
        <Stat.Content>
          <Stat.Label className="whitespace-nowrap">Registered</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={item.registeredCount} />
            <Stat.Unit>/ {item.capacity}</Stat.Unit>
          </Stat.Value>
        </Stat.Content>
      </Stat>
      <Stat role="group" aria-label="Checked in" className={cell}>
        <Stat.Content>
          <Stat.Label className="whitespace-nowrap">Checked in</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={item.checkedInCount} />
          </Stat.Value>
        </Stat.Content>
      </Stat>
      <Stat role="group" aria-label="Spots left" className={cell}>
        <Stat.Content>
          <Stat.Label className="whitespace-nowrap">Spots left</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={left} />
          </Stat.Value>
        </Stat.Content>
      </Stat>
    </div>
  );
}

export function CopyLink({ eventId }: { eventId: string }) {
  // The address is read after mount, so the server and browser render the same markup.
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${location.origin}/events/${eventId}`), [eventId]);
  return (
    <div data-arc>
      <CopyButton value={url} label="Copy event link" disabled={!url} />
    </div>
  );
}
