import { createFileRoute, Link } from "@tanstack/react-router";
import type { PublicEvent } from "@evently/shared";
import { useState } from "react";
import { Button, Input } from "@evently/ui";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import IconCalendarOff from "@tabler/icons-react/icons/IconCalendarOff";
import { Availability, Banner, Metadata, Failure, Pending, read } from "../events";
export const Route = createFileRoute("/")({
  loader: () => read<PublicEvent[]>(""),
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
      <div className="discovery">
        <h1>Upcoming events</h1>
        {events.length > 0 && (
          <div className="filters">
            <div className="searchBox">
              <IconSearch aria-hidden size={18} />
              <Input
                label="Search events or venues"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events or venues"
              />
            </div>
            <label className="availabilityFilter">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
              />
              Open spots only
            </label>
          </div>
        )}
      </div>
      {visible.length === 0 ? (
        <div className="empty">
          <IconCalendarOff aria-hidden size={36} />
          <h2 role="status">
            {events.length ? "No matching events" : "No events are listed yet."}
          </h2>
          {!!events.length && (
            <Button
              variant="secondary"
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
        <div className="grid">
          {visible.map((event, i) => (
            <Link
              key={event.eventId}
              className="card"
              to="/events/$eventId"
              params={{ eventId: event.eventId }}
            >
              <div className="cover">
                <Banner event={event} lazy={i >= 3} />
              </div>
              <div className="info">
                <h2>
                  {event.title}
                  <IconArrowUpRight aria-hidden size={21} />
                </h2>
                <Metadata event={event} />
                <Availability event={event} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
