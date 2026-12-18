import { createFileRoute, Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertDialog } from "panelui-web/alert-dialog";
import { Button, buttonVariants } from "panelui-web/button";
import { Frame } from "panelui-web/frame";
import { Spinner } from "panelui-web/spinner";
import { Tabs } from "panelui-web/tabs";
import type { Attendee, ManagedEvent } from "@evently/shared";
import IconBrandGoogleFilled from "@tabler/icons-react/icons/IconBrandGoogleFilled";
import IconCalendarEventFilled from "@tabler/icons-react/icons/IconCalendarEventFilled";
import IconCameraFilled from "@tabler/icons-react/icons/IconCameraFilled";
import IconEditFilled from "@tabler/icons-react/icons/IconEditFilled";
import IconExternalLinkFilled from "@tabler/icons-react/icons/IconExternalLinkFilled";
import IconCopyFilled from "@tabler/icons-react/icons/IconCopyFilled";
import IconPlusFilled from "@tabler/icons-react/icons/IconPlusFilled";
import IconTicketFilled from "@tabler/icons-react/icons/IconTicketFilled";
import IconUserFilled from "@tabler/icons-react/icons/IconUserFilled";
import SegmentedControl from "../arc/segmented-control/segmented-control";
import { CheckIn, Guests, useAdmission } from "../attendance";
import { Editor } from "../event-editor";
import { Banner, Metadata } from "../events";
import { RequestError, failure, request } from "../organizer-api";
import {
  BackLink,
  Capacity,
  CopyLink,
  EventStats,
  StatusBadge,
  cache,
  ended,
  forget,
  remember,
  remembered,
} from "../organizer-ui";
import { signOut, unsaved } from "../shell";
import { Notice } from "../ui";

type View = "new" | "edit" | "guests" | "entry";
type Search = { event?: string; view?: View; from?: string };
const id = /^[a-zA-Z0-9_-]{1,80}$/;
export const Route = createFileRoute("/organizer")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const event =
      typeof search.event === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(search.event)
        ? search.event
        : undefined;
    const view = search.view;
    return view === "new"
      ? typeof search.from === "string" && id.test(search.from)
        ? { view, from: search.from }
        : { view }
      : event
        ? { event, view: view === "entry" || view === "guests" ? view : "edit" }
        : {};
  },
  head: () => ({ meta: [{ title: "Organizer · Evently" }] }),
  component: Workspace,
});

function Workspace() {
  const { event, view, from } = Route.useSearch();
  const [email, setEmail] = useState(cache.email);
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    let live = true;
    request<{ email: string }>("session")
      .then((session) => {
        cache.email = session.email;
        if (live) setEmail(session.email);
      })
      .catch((e) => {
        if (live) setError(e);
      });
    function ended(e: Event) {
      unsaved.current = false;
      forget();
      setEmail("");
      setError((e as CustomEvent<RequestError>).detail);
    }
    window.addEventListener("evently:session", ended);
    return () => {
      live = false;
      window.removeEventListener("evently:session", ended);
    };
  }, []);
  if (error) return <Access error={error} />;
  if (!email)
    return (
      <div role="status" className="flex items-center gap-3 py-16 text-muted-foreground">
        <Spinner label="Loading organizer workspace" />
        Loading organizer workspace…
      </div>
    );
  if (view === "new") return <NewEvent key={from ?? "blank"} from={from} />;
  if (event) return <EventPage key={event} id={event} view={view ?? "edit"} />;
  return <Dashboard />;
}

function Access({ error }: { error: unknown }) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const status = error instanceof RequestError ? error.status : 0;
  async function act() {
    setProblem("");
    setPending(true);
    try {
      if (status === 401) {
        const { createAuthClient } = await import("better-auth/client");
        const res = await createAuthClient({ baseURL: location.origin }).signIn.social({
          provider: "google",
          callbackURL: `${location.origin}/organizer`,
          errorCallbackURL: `${location.origin}/organizer?error=oauth`,
        });
        if (res.error) throw new Error();
      } else await signOut();
    } catch {
      setProblem(
        status === 401
          ? "Could not start Google sign-in. Please try again."
          : "Sign-out failed. Please try again.",
      );
      setPending(false);
    }
  }
  return (
    <section className="enter mx-auto max-w-md py-8 text-center">
      <Frame variant="band">
        <Frame.Panel className="grid justify-items-center gap-4 p-8">
          <IconTicketFilled aria-hidden className="size-11 -rotate-12 text-primary" />
          <h1 className="text-3xl">
            {status === 401
              ? "Organizer sign-in"
              : status === 403
                ? "Access denied"
                : "Organizer unavailable"}
          </h1>
          <p role={status === 401 ? "status" : "alert"} className="text-muted-foreground">
            {status === 401 && location.search.includes("error=")
              ? "Google sign-in was cancelled or failed."
              : status === 401
                ? "Use your approved Google account to manage events."
                : failure(error)}
          </p>
          {problem && <Notice tone="destructive">{problem}</Notice>}
          {status === 401 || status === 403 ? (
            <Button size="lg" className="w-full" loading={pending} onClick={act}>
              {status === 401 ? (
                <>
                  <IconBrandGoogleFilled aria-hidden />
                  Continue with Google
                </>
              ) : (
                "Sign out"
              )}
            </Button>
          ) : (
            <Button size="lg" className="w-full" onClick={() => location.reload()}>
              Try again
            </Button>
          )}
          <Link to="/" className={buttonVariants({ variant: "link" })}>
            Browse public events
          </Link>
        </Frame.Panel>
      </Frame>
    </section>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const [list, setList] = useState(cache.list);
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState("All");
  const load = useCallback(() => {
    setProblem("");
    request<ManagedEvent[]>("events")
      .then((data) => {
        cache.list = data.map(remember);
        setList(cache.list);
      })
      .catch((e) => {
        if (!(e instanceof RequestError && (e.status === 401 || e.status === 403)))
          setProblem(failure(e));
      });
  }, []);
  useEffect(load, [load]);
  const shown = list
    ?.filter((e) => status === "All" || e.status === status.toUpperCase())
    .sort(
      (a, b) =>
        Number(ended(a)) - Number(ended(b)) ||
        (ended(a) ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt)),
    );
  return (
    <div className="enter mx-auto">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1>My events</h1>
        <Button size="lg" onClick={() => navigate({ to: "/organizer", search: { view: "new" } })}>
          <IconPlusFilled aria-hidden />
          Create event
        </Button>
      </div>
      {problem && (
        <div className="mb-5">
          <Notice tone="destructive">
            {problem}{" "}
            <Button variant="link" onClick={load}>
              Try again
            </Button>
          </Notice>
        </div>
      )}
      {!list ? (
        !problem && (
          <div role="status" className="flex items-center gap-3 py-12 text-muted-foreground">
            <Spinner label="Loading events" />
            Loading events…
          </div>
        )
      ) : !list.length ? (
        <div className="grid justify-items-center gap-3 rounded-3xl border border-dashed py-20 text-center">
          <IconCalendarEventFilled aria-hidden className="size-10 text-primary" />
          <h2 className="text-xl">Your first event starts here</h2>
          <p className="max-w-sm text-muted-foreground">
            Use Create event above to start a draft, add a banner, then publish when you're ready.
          </p>
        </div>
      ) : (
        <>
          <div data-arc className="mb-5 max-w-md">
            <SegmentedControl
              label="Filter events"
              fullWidth
              value={status}
              onValueChange={setStatus}
              options={["All", "Published", "Draft", "Closed"].map((value) => ({
                value,
                label: value,
                accessory: (
                  <span className="tabular-nums text-muted-foreground max-[360px]:hidden">
                    {list.filter((e) => value === "All" || e.status === value.toUpperCase()).length}
                  </span>
                ),
              }))}
            />
          </div>
          {!shown?.length ? (
            <p role="status" className="py-10 text-center text-muted-foreground">
              No {status.toLowerCase()} events.
            </p>
          ) : (
            <ul className="divide-y border-y">
              {shown.map((event, i) => (
                <li
                  key={event.eventId}
                  className="enter"
                  style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
                >
                  <article className="-mx-3 grid gap-4 rounded-2xl px-3 py-4 transition-colors duration-(--duration-fast) hover:bg-muted/60 sm:grid-cols-[11rem_minmax(0,1fr)] md:grid-cols-[11rem_minmax(0,1fr)_14rem] md:items-center md:gap-5">
                    <Link
                      to="/organizer"
                      search={{ event: event.eventId, view: "edit" }}
                      aria-label={`Open ${event.title}`}
                      tabIndex={-1}
                      className="max-sm:hidden"
                    >
                      <Banner
                        event={event}
                        lazy
                        className="rounded-xl"
                        transition={`banner-${event.eventId}`}
                      />
                    </Link>
                    <div className="grid min-w-0 content-start gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className="min-w-0 text-lg">
                          <Link
                            to="/organizer"
                            search={{ event: event.eventId, view: "edit" }}
                            className="hover:text-primary"
                          >
                            {event.title}
                          </Link>
                        </h2>
                        <StatusBadge item={event} />
                      </div>
                      <Metadata event={event} />
                    </div>
                    <div className="grid gap-3 max-md:sm:col-start-2">
                      <Capacity item={event} />
                      <Link
                        className={buttonVariants({
                          variant: event.status === "DRAFT" ? "outline" : "default",
                        })}
                        to="/organizer"
                        search={{
                          event: event.eventId,
                          view: event.status === "DRAFT" ? "edit" : "entry",
                        }}
                      >
                        {event.status === "DRAFT" ? (
                          <>
                            <IconEditFilled aria-hidden />
                            Edit draft
                          </>
                        ) : (
                          <>
                            <IconCameraFilled aria-hidden />
                            Check-in
                          </>
                        )}
                      </Link>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Asks before leaving with edits that were not saved. Moving between this event's tabs is not leaving. */
function LeaveGuard({ id }: { id?: string }) {
  const leaving = useRef(false);
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) =>
      unsaved.current &&
      !(id && (next.search as Search).event === id && next.pathname === "/organizer"),
    enableBeforeUnload: () => unsaved.current,
    withResolver: true,
  });
  return (
    <AlertDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => {
        if (!open && !leaving.current && blocker.status === "blocked") blocker.reset();
      }}
    >
      <AlertDialog.Content tone="destructive" size="sm">
        <AlertDialog.Title>Discard unsaved changes?</AlertDialog.Title>
        <AlertDialog.Description>
          Your edits to this event have not been saved.
        </AlertDialog.Description>
        <AlertDialog.Footer>
          <AlertDialog.Cancel>Keep editing</AlertDialog.Cancel>
          <AlertDialog.Action
            onClick={() => {
              leaving.current = true;
              unsaved.current = false;
              if (blocker.status === "blocked") blocker.proceed();
            }}
          >
            Discard
          </AlertDialog.Action>
        </AlertDialog.Footer>
      </AlertDialog.Content>
    </AlertDialog>
  );
}

function NewEvent({ from }: { from?: string }) {
  const navigate = useNavigate();
  const [template, setTemplate] = useState(from ? remembered(from) : undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!from || template) return;
    request<ManagedEvent>(`events/${from}`)
      .then((data) => {
        setTemplate(remember(data));
      })
      .catch(() => setFailed(true));
  }, [from, template]);
  if (from && !template && !failed)
    return (
      <div role="status" className="flex items-center gap-3 py-12 text-muted-foreground">
        <Spinner label="Loading event" />
        Loading event…
      </div>
    );
  return (
    <div className="enter mx-auto">
      <LeaveGuard />
      <BackLink />
      <h1 className="mb-2">Create event</h1>
      <p className="mb-6 min-h-6 text-muted-foreground">
        {template ? `Copied from ${template.title}. Choose new dates.` : ""}
      </p>
      <Editor
        template={template}
        saved={(data) =>
          navigate({ to: "/organizer", search: { event: data.eventId, view: "edit" } })
        }
      />
    </div>
  );
}

// Registrations only accumulate and check-in is final, even when the index lags.
function mergeGuests(previous: Attendee[] = [], incoming: Attendee[]) {
  const rows = new Map(incoming.map((row) => [row.registrationId, row]));
  for (const row of previous) {
    if (row.status === "CHECKED_IN" || !rows.has(row.registrationId))
      rows.set(row.registrationId, row);
  }
  return [...rows.values()];
}

function EventPage({ id, view }: { id: string; view: Exclude<View, "new"> }) {
  const [item, setItem] = useState(remembered(id));
  const [rows, setRows] = useState<Attendee[]>();
  const [guestError, setGuestError] = useState("");
  const [problem, setProblem] = useState("");
  const base = `events/${id}`;
  const loadGuests = useCallback(async () => {
    setGuestError("");
    try {
      const [current, guests] = await Promise.all([
        request<ManagedEvent>(base),
        request<Attendee[]>(`${base}/registrations`),
      ]);
      setItem(remember(current));
      setRows((old) => mergeGuests(old, guests));
    } catch (e) {
      setGuestError(failure(e));
    }
  }, [base]);
  useEffect(() => {
    let live = true;
    request<ManagedEvent>(base)
      .then((data) => {
        if (live) setItem(remember(data));
      })
      .catch((e) => {
        if (live && !(e instanceof RequestError && (e.status === 401 || e.status === 403)))
          setProblem(failure(e));
      });
    request<Attendee[]>(`${base}/registrations`)
      .then((data) => {
        if (live) setRows((old) => mergeGuests(old, data));
      })
      .catch((e) => {
        if (live) setGuestError(failure(e));
      });
    return () => {
      live = false;
    };
  }, [base]);
  const refresh = useCallback((next: ManagedEvent) => {
    setItem(remember(next));
  }, []);
  if (!item)
    return (
      <div className="mx-auto">
        <BackLink />
        {problem ? (
          <Notice tone="destructive">
            {problem}{" "}
            <Button variant="link" onClick={() => location.reload()}>
              Try again
            </Button>
          </Notice>
        ) : (
          <div role="status" className="flex items-center gap-3 py-12 text-muted-foreground">
            <Spinner label="Loading event" />
            Loading event…
          </div>
        )}
      </div>
    );
  return (
    <EventView
      item={item}
      view={view}
      rows={rows}
      setRows={setRows}
      guestError={guestError}
      loadGuests={loadGuests}
      refresh={refresh}
    />
  );
}

function EventView({
  item,
  view,
  rows,
  setRows,
  guestError,
  loadGuests,
  refresh,
}: {
  item: ManagedEvent;
  view: Exclude<View, "new">;
  rows?: Attendee[];
  setRows: (update: (old?: Attendee[]) => Attendee[] | undefined) => void;
  guestError: string;
  loadGuests: () => Promise<void>;
  refresh: (item: ManagedEvent) => void;
}) {
  const navigate = useNavigate();
  const id = item.eventId;
  const admission = useAdmission(item, refresh, setRows);
  // Guests keep registering while the page is open, so it catches up on its own and when the tab returns.
  const busy = admission.busy;
  useEffect(() => {
    const catchUp = () => {
      if (document.visibilityState === "visible" && !busy) void loadGuests();
    };
    const timer = setInterval(catchUp, 30000);
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", catchUp);
    };
  }, [loadGuests, busy]);
  const go = (next: Exclude<View, "new">) =>
    navigate({ to: "/organizer", search: { event: id, view: next }, replace: true });
  return (
    <div className="mx-auto">
      <LeaveGuard id={id} />
      <BackLink />
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <Banner
            event={item}
            className="h-16 w-28! shrink-0 rounded-xl max-sm:hidden"
            transition={`banner-${item.eventId}`}
          />
          <div className="grid min-w-0 gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-[clamp(1.6rem,3.4vw,2.25rem)]">{item.title}</h1>
              <StatusBadge item={item} />
            </div>
            <Metadata event={item} />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {item.status === "PUBLISHED" && !ended(item) && (
            <>
              <CopyLink eventId={item.eventId} />
              <Link
                className={buttonVariants({ variant: "outline", size: "lg" })}
                to="/events/$eventId"
                params={{ eventId: item.eventId }}
                target="_blank"
                rel="noopener"
              >
                Public page <IconExternalLinkFilled aria-hidden className="size-4" />
              </Link>
            </>
          )}
          <Link
            className={buttonVariants({ variant: "outline", size: "lg" })}
            to="/organizer"
            search={{ view: "new", from: item.eventId }}
          >
            <IconCopyFilled aria-hidden />
            Duplicate
          </Link>
        </div>
      </header>
      <EventStats item={item} />
      <Tabs
        variant="underline"
        value={view}
        onValueChange={(next) => go(next as Exclude<View, "new">)}
        className="mt-6"
      >
        <Tabs.List aria-label="Event sections" className="[&>[role=tab]]:h-11">
          <Tabs.Trigger value="edit">
            <IconEditFilled aria-hidden className="size-4 max-[400px]:hidden" />
            Details
          </Tabs.Trigger>
          <Tabs.Trigger value="guests">
            <IconUserFilled aria-hidden className="size-4 max-[400px]:hidden" />
            Attendees
            <Tabs.Badge>{item.registeredCount}</Tabs.Badge>
          </Tabs.Trigger>
          <Tabs.Trigger value="entry">
            <IconCameraFilled aria-hidden className="size-4 max-[400px]:hidden" />
            Check-in
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="edit" keepMounted>
          <Editor item={item} saved={refresh} />
        </Tabs.Content>
        <Tabs.Content value="guests" keepMounted>
          <Guests
            item={item}
            rows={rows}
            error={guestError}
            reload={loadGuests}
            admission={admission}
            goCheckIn={() => go("entry")}
          />
        </Tabs.Content>
        <Tabs.Content value="entry">
          <CheckIn item={item} rows={rows} admission={admission} findGuest={() => go("guests")} />
        </Tabs.Content>
      </Tabs>
    </div>
  );
}
