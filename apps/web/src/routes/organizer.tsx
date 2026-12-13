import { Attendance, BannerForm } from "../attendance";
import { createFileRoute, Link, useNavigate, useBlocker } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { Badge } from "panelui-web/badge";
import { Button, buttonVariants } from "panelui-web/button";
import { Chip } from "panelui-web/chip";
import { Field } from "panelui-web/field";
import { Frame } from "panelui-web/frame";
import { Textarea } from "panelui-web/textarea";
import { Notice, TextField } from "../ui";
import type { ManagedEvent } from "@evently/shared";
import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import IconLink from "@tabler/icons-react/icons/IconLink";
import IconScan from "@tabler/icons-react/icons/IconScan";
import IconTicket from "@tabler/icons-react/icons/IconTicket";
import IconBrandGoogle from "@tabler/icons-react/icons/IconBrandGoogle";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import { Metadata, Banner } from "../events";
import { request, RequestError, failure } from "../organizer-api";

type View = "new" | "edit" | "guests" | "entry";
type Search = { event?: string; view?: View };
export const Route = createFileRoute("/organizer")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const event =
      typeof search.event === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(search.event)
        ? search.event
        : undefined;
    const view = search.view;
    return view === "new"
      ? { view }
      : event
        ? { event, view: view === "entry" || view === "guests" ? view : "edit" }
        : {};
  },
  head: () => ({ meta: [{ title: "Organizer · Evently" }] }),
  component: Workspace,
});
function Workspace() {
  const { event, view } = Route.useSearch();
  return <WorkspacePage key={event ?? view ?? "list"} id={event} view={view} />;
}
function WorkspacePage({ id, view }: { id?: string; view?: View }) {
  const [email, setEmail] = useState("");
  const [list, setList] = useState<ManagedEvent[]>([]);
  const [item, setItem] = useState<ManagedEvent>();
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const isNew = view === "new";
  const [authError, setAuthError] = useState("");
  const [status, setStatus] = useState("All");
  const dirty = useRef(false);
  useBlocker({
    shouldBlockFn: () => dirty.current && !confirm("Discard unsaved changes?"),
    enableBeforeUnload: () => dirty.current,
  });
  useEffect(() => {
    function ended(e: Event) {
      dirty.current = false;
      setEmail("");
      setItem(undefined);
      setList([]);
      setError((e as CustomEvent<RequestError>).detail);
    }
    window.addEventListener("evently:session", ended);
    return () => window.removeEventListener("evently:session", ended);
  }, []);

  useEffect(() => {
    let live = true;
    async function load() {
      const session = await request<{ email: string }>("session");
      const data = id
        ? await request<ManagedEvent>(`events/${id}`)
        : isNew
          ? []
          : await request<ManagedEvent[]>("events");
      if (!live) return;
      setEmail(session.email);
      if (Array.isArray(data)) setList(data);
      else setItem(data);
    }
    load().catch((e) => {
      if (live) setError(e);
    });
    return () => {
      live = false;
    };
  }, [id, isNew]);
  async function auth(login: boolean) {
    if (!login && dirty.current && !confirm("Sign out and discard unsaved changes?")) return;
    setAuthError("");
    setPending(true);
    try {
      const { createAuthClient } = await import("better-auth/client");
      const client = createAuthClient({ baseURL: location.origin });
      const res = login
        ? await client.signIn.social({
            provider: "google",
            callbackURL: `${location.origin}/organizer`,
            errorCallbackURL: `${location.origin}/organizer?error=oauth`,
          })
        : await client.signOut();
      if (res.error) throw new Error();
      if (!login) {
        dirty.current = false;
        location.replace("/organizer");
      }
    } catch {
      setAuthError(
        login
          ? "Could not start Google sign-in. Please try again."
          : "Sign-out failed. Please try again.",
      );
      setPending(false);
    }
  }
  if (error) {
    const status = error instanceof RequestError ? error.status : 0;
    return (
      <section className="enter mx-auto max-w-md py-8 text-center">
        <Frame variant="band">
          <Frame.Panel className="grid justify-items-center gap-4 p-8">
            <IconTicket className="-rotate-12 text-primary" aria-hidden size={42} />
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
            {authError && <Notice tone="destructive">{authError}</Notice>}
            {status === 401 || status === 403 ? (
              <Button
                size="lg"
                className="w-full"
                loading={pending}
                onClick={() => auth(status === 401)}
              >
                {status === 401 ? (
                  <>
                    <IconBrandGoogle aria-hidden />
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
  if (!email)
    return (
      <p role="status" className="text-muted-foreground">
        Loading organizer workspace…
      </p>
    );
  return (
    <div className="enter mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {view ? (
          <Link
            className={buttonVariants({ variant: "ghost", className: "-ml-3" })}
            to="/organizer"
            search={{}}
          >
            <IconArrowLeft aria-hidden />
            My events
          </Link>
        ) : (
          <h1>My events</h1>
        )}
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="max-sm:hidden">{email}</span>
          <Button variant="outline" loading={pending} onClick={() => auth(false)}>
            Sign out
          </Button>
        </div>
      </div>
      {authError && <Notice tone="destructive">{authError}</Notice>}
      {view ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1>{item?.title ?? "Create event"}</h1>
            {item?.status === "PUBLISHED" && !ended(item) && (
              <div className="flex flex-wrap gap-3">
                <CopyLink eventId={item.eventId} />
                <Link
                  className={buttonVariants({ variant: "outline" })}
                  to="/events/$eventId"
                  params={{ eventId: item.eventId }}
                  target="_blank"
                  rel="noopener"
                >
                  Public page <IconExternalLink aria-hidden className="size-4" />
                </Link>
              </div>
            )}
          </div>
          {item && (
            <>
              <Counts item={item} className="mt-3 mb-6" />
              <nav
                className="mb-6 inline-flex max-w-full gap-1 rounded-xl bg-muted p-1"
                aria-label="Event tools"
              >
                {(["edit", "guests", "entry"] as const).map((tab) => (
                  <Link
                    key={tab}
                    to="/organizer"
                    search={{ event: id, view: tab }}
                    aria-current={view === tab ? "page" : undefined}
                    className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-xs"
                  >
                    {{ edit: "Details", guests: "Attendees", entry: "Check-in" }[tab]}
                  </Link>
                ))}
              </nav>
            </>
          )}
          <div className={item ? "" : "mt-6"}>
            {view === "edit" || view === "new" ? (
              <Editor
                dirty={dirty}
                item={item}
                saved={(data) => {
                  setItem(data);
                  if (!id)
                    navigate({ to: "/organizer", search: { event: data.eventId, view: "edit" } });
                }}
              />
            ) : (
              item && (
                <Attendance key={view} entry={view === "entry"} item={item} refresh={setItem} />
              )
            )}
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Chip.Group
              multiple={false}
              value={[status]}
              onValueChange={(next) => next[0] && setStatus(String(next[0]))}
              aria-label="Filter events"
            >
              {["All", "Published", "Draft", "Closed"].map((value) => (
                <Chip key={value} value={value} size="lg">
                  {value}
                </Chip>
              ))}
            </Chip.Group>
            <Button
              size="lg"
              onClick={() => navigate({ to: "/organizer", search: { view: "new" } })}
            >
              <IconPlus aria-hidden />
              Create event
            </Button>
          </div>
          {!list.length ? (
            <div className="grid justify-items-center gap-3 py-20 text-center text-muted-foreground">
              <IconTicket size={40} aria-hidden />
              <h2 className="text-lg">Your first event starts here</h2>
              <p>Create a draft, then publish it when you're ready.</p>
            </div>
          ) : (
            <Frame>
              <Frame.Header>
                <Frame.Title>Events</Frame.Title>
              </Frame.Header>
              <Frame.Panel>
                {list
                  .filter((e) => status === "All" || e.status === status.toUpperCase())
                  .map((event) => (
                    <article
                      className="grid items-center gap-4 p-4 md:grid-cols-[minmax(0,1fr)_16rem_8rem]"
                      key={event.eventId}
                    >
                      <Link
                        className="flex min-w-0 items-start gap-4 hover:text-primary"
                        to="/organizer"
                        search={{ event: event.eventId, view: "edit" }}
                      >
                        <Banner
                          event={event}
                          lazy
                          className="h-20 w-24! shrink-0 rounded-lg sm:w-32!"
                        />
                        <div className="min-w-0">
                          <h2 className="mb-2 text-lg">{event.title}</h2>
                          <Metadata event={event} />
                        </div>
                      </Link>
                      <Counts item={event} />
                      <Link
                        className={buttonVariants({
                          variant: "outline",
                          className: "justify-self-start md:justify-self-stretch",
                        })}
                        to="/organizer"
                        search={{
                          event: event.eventId,
                          view: event.status === "DRAFT" ? "edit" : "entry",
                        }}
                      >
                        {event.status === "DRAFT" ? (
                          "Edit draft"
                        ) : (
                          <>
                            <IconScan aria-hidden className="size-4" />
                            Check-in
                          </>
                        )}
                      </Link>
                    </article>
                  ))}
                {status !== "All" && !list.some((e) => e.status === status.toUpperCase()) && (
                  <p role="status" className="p-6 text-muted-foreground">
                    No {status.toLowerCase()} events.
                  </p>
                )}
              </Frame.Panel>
            </Frame>
          )}
        </>
      )}
    </div>
  );
}
const states = {
  PUBLISHED: ["success", "Published"],
  DRAFT: ["warning", "Draft"],
  CLOSED: ["secondary", "Closed"],
} as const;
export function Counts({ item, className = "" }: { item: ManagedEvent; className?: string }) {
  const [variant, label] =
    item.status === "PUBLISHED" && ended(item)
      ? (["secondary", "Ended"] as const)
      : states[item.status];
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground tabular-nums ${className}`}
    >
      <Badge variant={variant} dot>
        {label}
      </Badge>
      <span className="font-medium text-foreground">{item.registeredCount} registered</span>
      <span>{item.checkedInCount} checked in</span>
      <span>{item.capacity - item.registeredCount} left</span>
      <progress
        aria-label="Spots reserved"
        value={item.registeredCount}
        max={item.capacity}
        className="h-1.5 w-full max-w-64 appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
      />
    </div>
  );
}
const ended = (item: ManagedEvent) => Date.parse(item.endsAt) <= Date.now();
function CopyLink({ eventId }: { eventId: string }) {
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
      <IconLink aria-hidden />
      <span role="status">{label}</span>
    </Button>
  );
}
function localTime(time?: string) {
  return time ? new Date(Date.parse(time) + 8 * 3600000).toISOString().slice(0, 16) : "";
}
function Editor({
  item,
  saved,
  dirty,
}: {
  dirty: { current: boolean };
  item?: ManagedEvent;
  saved: (item: ManagedEvent) => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const closed = item?.status === "CLOSED";
  return (
    <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <Frame variant="band" className="min-w-0">
        <Frame.Header>
          <Frame.Title as="h2">Event details</Frame.Title>
        </Frame.Header>
        <Frame.Panel className="grid gap-4 p-5">
          <form
            onChange={() => {
              dirty.current = true;
              setMessage("");
              setError("");
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              const form = new FormData(e.currentTarget);
              const field = (k: string) => String(form.get(k) ?? "").trim();
              const startsAt = new Date(`${field("start")}:00+08:00`),
                endsAt = new Date(`${field("end")}:00+08:00`);
              const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
              setMessage("");
              setError("");
              if (!(endsAt > startsAt)) return setError("End time must follow start time.");
              if (
                action === "close" &&
                !confirm("Close registration permanently? You can still check in attendees.")
              )
                return;
              setPending(true);
              try {
                const values = {
                  title: field("title"),
                  venue: field("venue"),
                  description: field("description"),
                  capacity: Number(field("capacity")),
                  startsAt: startsAt.toISOString(),
                  endsAt: endsAt.toISOString(),
                };
                const updated = await request<ManagedEvent>(
                  item ? `events/${item.eventId}` : "events",
                  item
                    ? {
                        ...values,
                        version: item.version,
                        status:
                          action === "publish"
                            ? "PUBLISHED"
                            : action === "close"
                              ? "CLOSED"
                              : item.status,
                      }
                    : values,
                  item ? "PATCH" : "POST",
                );
                dirty.current = false;
                saved(updated);
                setMessage(
                  action === "close"
                    ? "Registration closed."
                    : action === "publish"
                      ? "Event published."
                      : "Changes saved.",
                );
              } catch (e) {
                setError(failure(e));
              } finally {
                setPending(false);
              }
            }}
          >
            <fieldset disabled={pending || closed} className="grid min-w-0 gap-4">
              <legend className="sr-only">Event details</legend>
              <TextField
                label="Event title"
                name="title"
                required
                maxLength={140}
                defaultValue={item?.title}
              />
              <Field>
                <Field.Label>Description</Field.Label>
                <Textarea
                  name="description"
                  required
                  maxLength={5000}
                  minRows={4}
                  defaultValue={item?.description}
                />
              </Field>
              <TextField
                name="venue"
                label="Venue"
                required
                maxLength={240}
                defaultValue={item?.venue}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Start (MYT)"
                  type="datetime-local"
                  name="start"
                  required
                  defaultValue={localTime(item?.startsAt)}
                />
                <TextField
                  label="End (MYT)"
                  type="datetime-local"
                  name="end"
                  required
                  defaultValue={localTime(item?.endsAt)}
                />
              </div>
              <TextField
                label="Capacity"
                type="number"
                name="capacity"
                min={Math.max(1, item?.registeredCount ?? 0)}
                required
                defaultValue={item?.capacity}
              />
              {!closed && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    size="lg"
                    variant={item?.status === "DRAFT" ? "outline" : "default"}
                    loading={pending}
                    type="submit"
                    value="save"
                  >
                    {item ? "Save changes" : "Save draft"}
                  </Button>
                  {item?.status === "DRAFT" && (
                    <Button size="lg" type="submit" value="publish">
                      Publish event
                    </Button>
                  )}
                  {item?.status === "PUBLISHED" && (
                    <Button size="lg" variant="destructive" type="submit" value="close">
                      Close registration
                    </Button>
                  )}
                </div>
              )}
            </fieldset>
          </form>
          {error && (
            <Notice tone="destructive">
              {error}{" "}
              <Button variant="link" onClick={() => location.reload()}>
                Reload
              </Button>
            </Notice>
          )}
          <div role="status">
            {message && (
              <Notice tone="success" role="none">
                {message}
              </Notice>
            )}
          </div>
        </Frame.Panel>
      </Frame>
      {item && !closed ? (
        <BannerForm item={item} saved={saved} />
      ) : (
        <aside>
          <Frame variant="band">
            <Frame.Header>
              <Frame.Title as="h2">
                {closed ? "Registration closed" : "Before you publish"}
              </Frame.Title>
            </Frame.Header>
            <Frame.Panel className="p-5 text-sm text-muted-foreground">
              {closed
                ? "You can still check in guests and export attendance."
                : "Save your draft to add a banner. Only you can see it until you publish."}
            </Frame.Panel>
          </Frame>
        </aside>
      )}
    </section>
  );
}
