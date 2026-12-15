import { createFileRoute, Link } from "@tanstack/react-router";
import type { PublicEvent } from "@evently/shared";
import { useState } from "react";
import { Button } from "panelui-web/button";
import { Checkbox } from "panelui-web/checkbox";
import { Frame } from "panelui-web/frame";
import { Input } from "panelui-web/input";
import { Label } from "panelui-web/label";
import IconCaretRightFilled from "@tabler/icons-react/icons/IconCaretRightFilled";
import IconSearchFilled from "@tabler/icons-react/icons/IconSearchFilled";
import IconCalendarEventFilled from "@tabler/icons-react/icons/IconCalendarEventFilled";
import { Availability, Banner, Metadata, Failure, Pending, read } from "../events";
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
  const visible = events.filter(
    (e) =>
      (!available || e.registeredCount < e.capacity) &&
      `${e.title} ${e.venue}`.toLowerCase().includes(term),
  );
  return (
    <>
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((event, i) => (
            <Link
              key={event.eventId}
              className="enter group min-w-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              style={{ animationDelay: `${Math.min(i, 9) * 35}ms` }}
              to="/events/$eventId"
              params={{ eventId: event.eventId }}
            >
              <Frame variant="band" className="h-full">
                <Frame.Panel className="h-full overflow-hidden">
                  <div className="overflow-hidden">
                    <Banner
                      event={event}
                      lazy={i >= 3}
                      transition={`banner-${event.eventId}`}
                      className="transition-transform duration-300 ease-(--ease-standard) group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="grid justify-items-start gap-3 p-4">
                    <h2 className="flex w-full items-center justify-between gap-2 text-lg group-hover:text-primary">
                      {event.title}
                      <IconCaretRightFilled
                        aria-hidden
                        size={18}
                        className="shrink-0 transition-transform duration-200 ease-(--ease-standard) group-hover:translate-x-0.5"
                      />
                    </h2>
                    <Metadata event={event} />
                    <Availability event={event} />
                  </div>
                </Frame.Panel>
              </Frame>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
