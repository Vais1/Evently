import { RangeMeter } from "panelui-web/range-meter";
import { createFileRoute, Link } from "@tanstack/react-router";
import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconPrinter from "@tabler/icons-react/icons/IconPrinter";
import IconCircleCheck from "@tabler/icons-react/icons/IconCircleCheck";
import { validate, type PublicEvent, type Ticket, type ApiError } from "@evently/shared";
import { Button, Input } from "@evently/ui";
import { useState, useRef, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Availability, Banner, Metadata, Pending, read, Failure } from "../events";
export const Route = createFileRoute("/events/$eventId")({
  loader: ({ params }) => read<PublicEvent | null>(`/${encodeURIComponent(params.eventId)}`),
  pendingComponent: Pending,
  errorComponent: Failure,
  component: Details,
});
function Details() {
  const event = Route.useLoaderData();
  return (
    <>
      <Link className="back" to="/">
        <IconArrowLeft aria-hidden />
        All events
      </Link>
      {event ? (
        <Registration key={event.eventId} event={event} />
      ) : (
        <h1>Registration is closed or this event is unavailable.</h1>
      )}
    </>
  );
}
function Registration({ event }: { event: PublicEvent }) {
  const [ticket, setTicket] = useState<Ticket>();
  const [errors, setErrors] = useState<Partial<ReturnType<typeof validate>>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(false);
  const locked = useRef(false);
  if (ticket) return <Confirmation ticket={ticket} />;
  return (
    <div className="detail">
      <section>
        <Banner event={event} />
        <h1>{event.title}</h1>
        <Metadata event={event} />
        <p>{event.description}</p>
      </section>
      <aside>
        <h2>Registration</h2>
        {!closed && (
          <>
            <Availability event={event} />
            <div className="capacity">
              <RangeMeter
                min={0}
                max={event.capacity}
                value={event.capacity - event.registeredCount}
                label="Spots remaining"
                valueText={`${event.capacity - event.registeredCount} of ${event.capacity}`}
                color={event.capacity === event.registeredCount ? "destructive" : "success"}
              />
              <RangeMeter.Scale start="Full" end={`${event.capacity} spots`} />
            </div>
          </>
        )}
        {event.registeredCount < event.capacity && !closed && (
          <form
            aria-busy={pending}
            noValidate
            method="post"
            onSubmit={async (e) => {
              e.preventDefault();
              if (locked.current) return;
              setMessage("");
              const data = new FormData(e.currentTarget);
              const guest = { name: String(data.get("name")), email: String(data.get("email")) };
              const issues = validate(guest);
              setErrors(issues);
              if (issues.name || issues.email) {
                document.getElementById(issues.name ? "name" : "email")?.focus();
                return;
              }
              locked.current = true;
              setPending(true);
              try {
                const res = await fetch(
                  `/api/events/${encodeURIComponent(event.eventId)}/registrations`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(guest),
                    signal: AbortSignal.timeout(15000),
                  },
                );
                if (res.status === 201) {
                  setTicket(await res.json());
                  return;
                }
                const { error } = (await res.json()) as ApiError;
                if (error.code === "DUPLICATE_EMAIL") {
                  setErrors({ email: error.message });
                  document.getElementById("email")?.focus();
                } else {
                  setMessage(error.message);
                  setClosed(["EVENT_FULL", "EVENT_CLOSED"].includes(error.code));
                }
              } catch {
                setMessage(
                  "We could not confirm registration. Try again or contact the organizer if your email is already registered.",
                );
              } finally {
                locked.current = false;
                setPending(false);
              }
            }}
          >
            <Input
              id="name"
              label="Full name"
              name="name"
              autoComplete="name"
              required
              readOnly={pending}
              error={errors.name}
            />
            <Input
              id="email"
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              required
              readOnly={pending}
              error={errors.email}
            />
            <small>Your ticket appears here only once. Save it before leaving.</small>
            <Button type="submit" size="lg" loading={pending} disabled={pending}>
              {pending ? "Registering…" : "Register"}
            </Button>
          </form>
        )}
        {message && <p role="alert">{message}</p>}
      </aside>
    </div>
  );
}
function Confirmation({ ticket }: { ticket: Ticket }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="ticket">
      <IconCircleCheck aria-hidden size={42} />
      <h1 ref={heading} tabIndex={-1}>
        You’re registered
      </h1>
      <p>
        Save this ticket now. Show the QR code or ticket code at entry. You won’t be able to reopen
        it after leaving this page.
      </p>
      <h2>{ticket.event.title}</h2>
      <Metadata event={ticket.event} />
      <QRCodeSVG
        title="Entry QR code"
        value={ticket.qrPayload}
        size={210}
        marginSize={4}
        level="M"
      />
      <code>{ticket.ticketCode}</code>
      <Button size="lg" onClick={() => window.print()}>
        <IconPrinter aria-hidden />
        Print or save as PDF
      </Button>
    </section>
  );
}
