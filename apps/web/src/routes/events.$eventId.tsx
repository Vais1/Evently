import { Button, buttonVariants } from "panelui-web/button";
import { Frame } from "panelui-web/frame";
import { Notice, TextField } from "../ui";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import IconCaretLeftFilled from "@tabler/icons-react/icons/IconCaretLeftFilled";
import IconDownloadFilled from "@tabler/icons-react/icons/IconDownloadFilled";
import IconCircleCheckFilled from "@tabler/icons-react/icons/IconCircleCheckFilled";
import { validate, type PublicEvent, type Ticket, type ApiError } from "@evently/shared";
import { useState, useRef, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Availability,
  Banner,
  EventActions,
  Metadata,
  Pending,
  WhenBadge,
  read,
  Failure,
  eventTime,
} from "../events";
import { addToCalendar } from "../calendar";
import IconCalendarEventFilled from "@tabler/icons-react/icons/IconCalendarEventFilled";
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
      <Link
        className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-5 print:hidden" })}
        to="/"
      >
        <IconCaretLeftFilled aria-hidden />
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
  const storageKey = `evently:pending:${event.eventId}`;
  const retryKey = useRef("");
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    try {
      retryKey.current = sessionStorage.getItem(storageKey) ?? "";
      setRetrying(Boolean(retryKey.current));
    } catch {
      // Storage may be disabled. Keep the key in memory for this page.
    }
    setReady(true);
  }, [storageKey]);
  const [ticket, setTicket] = useState<Ticket>();
  const [errors, setErrors] = useState<Partial<ReturnType<typeof validate>>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(false);
  const locked = useRef(false);
  useBlocker({ shouldBlockFn: () => locked.current, enableBeforeUnload: () => locked.current });
  if (ticket) return <Confirmation ticket={ticket} />;
  return (
    <div className="enter grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(22rem,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
      <section className="min-w-0">
        <div className="relative overflow-hidden rounded-3xl">
          <Banner
            event={event}
            className="max-lg:max-h-[34vh]"
            transition={`banner-${event.eventId}`}
          />
          <WhenBadge event={event} className="absolute top-4 left-4" />
        </div>
        <h1 className="mt-6 mb-4">{event.title}</h1>
        <Metadata event={event} />
        <div className="mt-5">
          <EventActions event={event} />
        </div>
      </section>
      <aside className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Frame variant="band">
          <Frame.Header className="flex-wrap">
            <Frame.Title as="h2">Registration</Frame.Title>
            {!closed && (
              <Frame.Action>
                <Availability event={event} />
              </Frame.Action>
            )}
          </Frame.Header>
          <Frame.Panel className="grid gap-5 p-5">
            {!closed && (
              // biome-ignore lint/a11y/useSemanticElements: <meter> cannot be styled consistently across browsers
              <div
                role="meter"
                aria-label="Spots remaining"
                aria-valuemin={0}
                aria-valuemax={event.capacity}
                aria-valuenow={event.capacity - event.registeredCount}
                aria-valuetext={`${event.capacity - event.registeredCount} of ${event.capacity}`}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-success"
                  style={{ width: `${(1 - event.registeredCount / event.capacity) * 100}%` }}
                />
              </div>
            )}
            {(event.registeredCount < event.capacity || retrying) && !closed && (
              <form
                className="grid gap-4"
                aria-busy={pending}
                noValidate
                method="post"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (locked.current) return;
                  setMessage("");
                  const data = new FormData(e.currentTarget);
                  const guest = {
                    name: String(data.get("name")),
                    email: String(data.get("email")),
                  };
                  const issues = validate(guest);
                  setErrors(issues);
                  if (issues.name || issues.email) {
                    document.getElementById(issues.name ? "name" : "email")?.focus();
                    return;
                  }
                  locked.current = true;
                  setPending(true);
                  try {
                    retryKey.current ||= Array.from(
                      crypto.getRandomValues(new Uint8Array(32)),
                      (b) => b.toString(16).padStart(2, "0"),
                    ).join("");
                    try {
                      sessionStorage.setItem(storageKey, retryKey.current);
                    } catch {
                      // The in-memory key still works until reload.
                    }
                    const res = await fetch(
                      `/api/events/${encodeURIComponent(event.eventId)}/registrations`,
                      {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "Idempotency-Key": retryKey.current,
                        },
                        body: JSON.stringify(guest),
                        signal: AbortSignal.timeout(15000),
                      },
                    );
                    if (res.status === 201) {
                      setTicket(await res.json());
                      retryKey.current = "";
                      try {
                        sessionStorage.removeItem(storageKey);
                      } catch {
                        // Storage may be disabled.
                      }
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
                      "We could not confirm registration. Retry here with the same details within 15 minutes. If registration closes, contact the organizer.",
                    );
                  } finally {
                    locked.current = false;
                    setPending(false);
                  }
                }}
              >
                <TextField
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
                <TextField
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
                <p className="text-xs text-muted-foreground">
                  Your ticket appears once. Save it after registering.
                </p>
                <Button type="submit" size="lg" loading={pending} disabled={!ready}>
                  {pending ? "Registering…" : "Register"}
                </Button>
              </form>
            )}
            {message && <Notice tone="destructive">{message}</Notice>}
          </Frame.Panel>
        </Frame>
      </aside>
      <p className="max-w-[68ch] border-t pt-5 leading-relaxed whitespace-pre-line lg:col-start-1">
        {event.description}
      </p>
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
      ctx.fillStyle = "#4b37ad";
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
    <section className="enter mx-auto grid max-w-xl gap-5 text-center">
      <h1
        ref={heading}
        tabIndex={-1}
        className="flex items-center justify-center gap-3 outline-none"
      >
        <IconCircleCheckFilled aria-hidden className="size-9 text-success" />
        You’re registered
      </h1>
      <p className="text-muted-foreground print:hidden">
        Save your ticket now. Show the QR or code at entry.
      </p>
      <Frame variant="band" className="break-inside-avoid">
        <Frame.Panel className="overflow-hidden">
          <div className="grid justify-items-center gap-3 bg-accent p-6">
            <h2 className="text-2xl">{ticket.event.title}</h2>
            <div className="text-left">
              <Metadata event={ticket.event} />
            </div>
          </div>
          <div
            ref={qr}
            className="relative grid justify-items-center gap-1 border-t-2 border-dashed px-3 pt-2 pb-6"
          >
            {/* Notches where the ticket tears off. */}
            <span
              aria-hidden
              className="absolute -top-3 -left-3 size-6 rounded-full bg-background"
            />
            <span
              aria-hidden
              className="absolute -top-3 -right-3 size-6 rounded-full bg-background"
            />
            <QRCodeSVG
              title="Entry QR code"
              value={ticket.qrPayload}
              size={208}
              marginSize={4}
              level="M"
            />
            <code className="font-mono text-[clamp(0.82rem,3.8vw,1.15rem)] font-semibold tracking-wide">
              {ticket.ticketCode.match(/.{1,4}/g)?.map((group, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed groups of one immutable code
                <span key={i} className="ml-[0.45em] first:ml-0">
                  {group}
                </span>
              ))}
            </code>
          </div>
        </Frame.Panel>
      </Frame>
      <div className="flex flex-col justify-center gap-3 sm:flex-row print:hidden">
        <Button size="lg" loading={saving} onClick={download}>
          <IconDownloadFilled aria-hidden />
          Save ticket
        </Button>
        <Button size="lg" variant="outline" onClick={() => addToCalendar(ticket.event)}>
          <IconCalendarEventFilled aria-hidden />
          Add to calendar
        </Button>
        <Button size="lg" variant="outline" onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </div>
      <p role="status" className="text-sm text-muted-foreground print:hidden">
        {notice ||
          "Leaving clears this ticket. If you lose it, ask the organizer to verify your name and email at entry."}
      </p>
    </section>
  );
}
