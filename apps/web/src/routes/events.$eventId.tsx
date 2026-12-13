import { RangeMeter } from "panelui-web/range-meter";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconPrinter from "@tabler/icons-react/icons/IconPrinter";
import IconCircleCheck from "@tabler/icons-react/icons/IconCircleCheck";
import { validate, type PublicEvent, type Ticket, type ApiError } from "@evently/shared";
import { Button, Input } from "@evently/ui";
import { useState, useRef, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Availability, Banner, Metadata, Pending, read, Failure, eventTime } from "../events";
export const Route = createFileRoute("/events/$eventId")({
  loader: ({ params }) => read<PublicEvent | null>(`/${encodeURIComponent(params.eventId)}`),
  pendingComponent: Pending,
  errorComponent: Failure,
  component: Details,
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? "Event"} · Evently` }] }),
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
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [ticket, setTicket] = useState<Ticket>();
  const [errors, setErrors] = useState<Partial<ReturnType<typeof validate>>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(false);
  const locked = useRef(false);
  useBlocker({ shouldBlockFn: () => locked.current, enableBeforeUnload: () => locked.current });
  if (ticket) return <Confirmation ticket={ticket} />;
  return (
    <div className="detail">
      <section>
        <Banner event={event} />
        <h1>{event.title}</h1>
        <Metadata event={event} />
        <p className="description">{event.description}</p>
      </section>
      <aside>
        <h2>Registration{!closed && <Availability event={event} />}</h2>
        {!closed && (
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
              disabled={!ready}
              readOnly={pending}
              onChange={() => setErrors((old) => ({ ...old, name: undefined }))}
              error={errors.name}
            />
            <Input
              id="email"
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={!ready}
              readOnly={pending}
              onChange={() => setErrors((old) => ({ ...old, email: undefined }))}
              error={errors.email}
            />
            <small>Your ticket appears once. Save it after registering.</small>
            <Button
              type="submit"
              size="lg"
              loading={!ready || pending}
              disabled={!ready || pending}
            >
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
  const qr = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  async function download() {
    const svg = qr.current?.querySelector("svg");
    if (!svg) return;
    setSaving(true);
    try {
      const image = new Image();
      image.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 1190;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error();
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 960, 1190);
      ctx.textAlign = "center";
      ctx.fillStyle = "#5140b9";
      ctx.font = "bold 40px sans-serif";
      ctx.fillText("Evently", 480, 90);
      ctx.fillStyle = "#19172a";
      ctx.font = "bold 52px sans-serif";
      ctx.fillText(ticket.event.title, 480, 200, 850);
      ctx.font = "34px sans-serif";
      ctx.fillText(eventTime(ticket.event), 480, 275, 840);
      ctx.fillText(ticket.event.venue, 480, 330, 840);
      ctx.drawImage(image, 150, 364, 660, 660);
      ctx.font = "bold 48px monospace";
      ctx.fillText(ticket.ticketCode, 480, 1080, 880);
      const a = document.createElement("a");
      a.download = "evently-ticket.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
      setNotice("Keep the image private. Anyone with this code can use your ticket.");
    } catch {
      setNotice("Could not create an image. Print or save a PDF instead.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="confirmation">
      <h1 ref={heading} tabIndex={-1}>
        <IconCircleCheck aria-hidden />
        You’re registered
      </h1>
      <p>Save your ticket now. Show the QR or code at entry.</p>
      <div className="ticket">
        <div className="ticketDetails">
          <h2>{ticket.event.title}</h2>
          <Metadata event={ticket.event} />
        </div>
        <div ref={qr} className="ticketStub">
          <QRCodeSVG
            title="Entry QR code"
            value={ticket.qrPayload}
            size={208}
            marginSize={4}
            level="M"
          />
          <code>{ticket.ticketCode}</code>
        </div>
      </div>
      <div className="ticketActions">
        <Button size="lg" loading={saving} onClick={download}>
          <IconDownload aria-hidden />
          Save ticket
        </Button>
        <Button size="lg" variant="secondary" onClick={() => window.print()}>
          <IconPrinter aria-hidden />
          Print or save as PDF
        </Button>
      </div>
      <small role="status">
        {notice ||
          "Leaving clears this ticket. If you lose it, ask the organizer to verify your name and email at entry."}
      </small>
    </section>
  );
}
