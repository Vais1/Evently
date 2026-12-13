import { createFileRoute, Link } from "@tanstack/react-router";
import type { PublicEvent } from "@evently/shared";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import { Availability, Banner, Metadata, Failure, Pending, read } from "../events";
export const Route = createFileRoute("/")({
  loader: () => read<PublicEvent[]>(""),
  component: List,
  errorComponent: Failure,
  pendingComponent: Pending,
});
function List() {
  const events = Route.useLoaderData() ?? [];
  return (
    <>
      <h1>Upcoming events</h1>
      {!events.length ? (
        <p>No events are listed yet.</p>
      ) : (
        <div className="grid">
          {events.map((event) => (
            <Link
              key={event.eventId}
              className="card"
              to="/events/$eventId"
              params={{ eventId: event.eventId }}
            >
              <Banner event={event} />
              <div className="info">
                <Availability event={event} />
                <h2>
                  {event.title}
                  <IconArrowUpRight aria-hidden />
                </h2>
                <Metadata event={event} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
