import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { RollingNumber } from "panelui-web/rolling-number";
import { Stat } from "panelui-web/stat";
import type { ManagedEvent } from "@evently/shared";
import IconCaretLeftFilled from "@tabler/icons-react/icons/IconCaretLeftFilled";
import IconLinkFilled from "@tabler/icons-react/icons/IconLinkFilled";
import { Meter } from "./fields";

/** What the organizer already saw this visit, so moving between pages shows content at once and refreshes behind it. */
export const cache = { email: "", list: undefined as ManagedEvent[] | undefined };
const events = new Map<string, ManagedEvent>();
export const remembered = (id: string) => events.get(id);
export function remember(...items: ManagedEvent[]) {
  for (const item of items) events.set(item.eventId, item);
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

/** The three numbers an organizer watches on the day. They roll when a check-in lands. */
export function EventStats({ item }: { item: ManagedEvent }) {
  const left = Math.max(0, item.capacity - item.registeredCount);
  const cell = "min-w-0 rounded-2xl border bg-card p-4 max-sm:p-3";
  return (
    <div className="grid grid-cols-3 gap-3">
      <Stat role="group" aria-label="Registered" className={cell}>
        <Stat.Content>
          <Stat.Label>Registered</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={item.registeredCount} />
            <Stat.Unit>/ {item.capacity}</Stat.Unit>
          </Stat.Value>
        </Stat.Content>
      </Stat>
      <Stat role="group" aria-label="Checked in" className={cell}>
        <Stat.Content>
          <Stat.Label>Checked in</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={item.checkedInCount} />
          </Stat.Value>
        </Stat.Content>
      </Stat>
      <Stat role="group" aria-label="Spots left" className={cell}>
        <Stat.Content>
          <Stat.Label>Spots left</Stat.Label>
          <Stat.Value size="md" className="tabular-nums">
            <RollingNumber value={left} />
          </Stat.Value>
        </Stat.Content>
      </Stat>
    </div>
  );
}

export function CopyLink({ eventId }: { eventId: string }) {
  const [label, setLabel] = useState("Copy event link");
  return (
    <Button
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${location.origin}/events/${eventId}`);
          setLabel("Link copied");
        } catch {
          setLabel("Copy failed. Open the public page.");
        }
      }}
    >
      <IconLinkFilled aria-hidden />
      <span role="status">{label}</span>
    </Button>
  );
}
