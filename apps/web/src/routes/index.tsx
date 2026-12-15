import { createFileRoute, Link } from "@tanstack/react-router";
import type { PublicEvent } from "@evently/shared";
import { useState } from "react";
import { Button, buttonVariants } from "panelui-web/button";
import { Checkbox } from "panelui-web/checkbox";
import { Input } from "panelui-web/input";
import { Label } from "panelui-web/label";
import IconCaretRightFilled from "@tabler/icons-react/icons/IconCaretRightFilled";
import IconSearchFilled from "@tabler/icons-react/icons/IconSearchFilled";
import IconCalendarEventFilled from "@tabler/icons-react/icons/IconCalendarEventFilled";
import { Availability, Banner, Metadata, Failure, Pending, WhenBadge, read } from "../events";
export const Route = createFileRoute("/")({
  loader: () => read<PublicEvent[]>(""),
  head: () => ({ meta: [{ title: "Upcoming events · Evently" }] }),
  component: List,
  errorComponent: Failure,
  pendingComponent: Pending,
});
function List() {
  const events = Route.useLoaderData() ?? [];
  const [query, setQuery] = useState("");
  const [available, setAvailable] = useState(false);
  const term = query.trim().toLowerCase();
  const filtered = Boolean(term) || available;
  const visible = events.filter(
    (e) =>
      (!available || e.registeredCount < e.capacity) &&
      `${e.title} ${e.venue}`.toLowerCase().includes(term),
  );
  // With nothing filtered, the soonest event leads the page and the rest follow.
  const lead = filtered ? undefined : visible[0];
  const rest = filtered ? visible : visible.slice(1);
  return (
    <>
      <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <h1>Upcoming events</h1>
        {events.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Input.Group size="lg" className="sm:w-72">
              <Input.Addon>
                <IconSearchFilled aria-hidden />
              </Input.Addon>
              <Input
                aria-label="Search events or venues"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events or venues"
              />
            </Input.Group>
            <Label className="min-h-11 w-auto shrink-0 cursor-pointer">
              <Checkbox checked={available} onCheckedChange={setAvailable} />
              <Label.Text>Open spots only</Label.Text>
            </Label>
          </div>
        )}
      </div>
      {visible.length === 0 ? (
        <div className="enter grid justify-items-center gap-4 py-20 text-center text-muted-foreground">
          <IconCalendarEventFilled aria-hidden size={36} />
          <h2 role="status">
            {events.length ? "No matching events" : "No events are listed yet."}
          </h2>
          {!!events.length && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setQuery("");
                setAvailable(false);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-12">
          {lead && (
            <Link
              className="enter group grid gap-6 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-center lg:gap-10"
              to="/events/$eventId"
              params={{ eventId: lead.eventId }}
            >
              <div className="relative overflow-hidden rounded-3xl">
                <Banner
                  event={lead}
                  className="transition-transform duration-(--duration-considered) ease-(--ease-standard) group-hover:scale-[1.02]"
                  transition={`banner-${lead.eventId}`}
                />
                <WhenBadge event={lead} className="absolute top-4 left-4" />
              </div>
              <div className="grid justify-items-start gap-4">
                <h2 className="text-[clamp(1.6rem,3vw,2.5rem)] leading-tight">{lead.title}</h2>
                <Metadata event={lead} />
                <Availability event={lead} />
                <span className={buttonVariants({ size: "lg", className: "mt-2" })}>
                  See details
                  <IconCaretRightFilled aria-hidden className="size-4" />
                </span>
              </div>
            </Link>
          )}
          {rest.length > 0 && (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((event, i) => (
                <Link
                  key={event.eventId}
                  className="enter group grid min-w-0 content-start gap-4 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  style={{ animationDelay: `${Math.min(i, 9) * 35}ms` }}
                  to="/events/$eventId"
                  params={{ eventId: event.eventId }}
                >
                  <div className="relative overflow-hidden rounded-2xl">
                    <Banner
                      event={event}
                      lazy={i >= 3}
                      transition={`banner-${event.eventId}`}
                      className="transition-transform duration-(--duration-considered) ease-(--ease-standard) group-hover:scale-[1.03]"
                    />
                    <WhenBadge event={event} className="absolute top-3 left-3" />
                  </div>
                  <div className="grid justify-items-start gap-2.5">
                    <h2 className="flex w-full items-center justify-between gap-2 text-lg group-hover:text-primary">
                      {event.title}
                      <IconCaretRightFilled
                        aria-hidden
                        size={18}
                        className="shrink-0 transition-transform duration-(--duration-fast) ease-(--ease-standard) group-hover:translate-x-0.5"
                      />
                    </h2>
                    <Metadata event={event} />
                    <Availability event={event} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
