import { Attendance, BannerForm } from "../attendance";
import { createFileRoute, Link, useNavigate, useBlocker } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { Button, Input } from "@evently/ui";
import type { ManagedEvent } from "@evently/shared";
import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import IconScan from "@tabler/icons-react/icons/IconScan";
import IconTicket from "@tabler/icons-react/icons/IconTicket";
import IconBrandGoogle from "@tabler/icons-react/icons/IconBrandGoogle";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import { Metadata, Banner } from "../events";
import { request, RequestError, failure } from "../organizer-api";
import "../organizer.css";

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
      <section className="access">
        <IconTicket className="accessIcon" aria-hidden size={42} />
        <h1>
          {status === 401
            ? "Organizer sign-in"
            : status === 403
              ? "Access denied"
              : "Organizer unavailable"}
        </h1>
        <p role={status === 401 ? "status" : "alert"}>
          {status === 401 && location.search.includes("error=")
            ? "Google sign-in was cancelled or failed."
            : status === 401
              ? "Use your approved Google account to manage events."
              : failure(error)}
        </p>
        {authError && <p role="alert">{authError}</p>}
        {status === 401 || status === 403 ? (
          <Button size="lg" loading={pending} onClick={() => auth(status === 401)}>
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
          <Button onClick={() => location.reload()}>Try again</Button>
        )}
        <Link to="/">Browse public events</Link>
      </section>
    );
  }
  if (!email) return <p role="status">Loading organizer workspace…</p>;
  return (
    <div className="workspace">
      <div className="line identity">
        {view ? (
          <Link className="back" to="/organizer" search={{}}>
            <IconArrowLeft aria-hidden />
            My events
          </Link>
        ) : (
          <h1>My events</h1>
        )}
        <div className="actions">
          <span>{email}</span>
          <Button variant="ghost" loading={pending} onClick={() => auth(false)}>
            Sign out
          </Button>
        </div>
      </div>
      {authError && <p role="alert">{authError}</p>}
      {view ? (
        <>
          <div className="line eventTitle">
            <h1>{item?.title ?? "Create event"}</h1>
            {item?.status === "PUBLISHED" && (
              <Link
                className="publicLink"
                to="/events/$eventId"
                params={{ eventId: item.eventId }}
                target="_blank"
                rel="noopener"
              >
                Public page <IconExternalLink size={17} aria-hidden />
              </Link>
            )}
          </div>
          {item && (
            <>
              <Counts item={item} />
              <nav className="tabs" aria-label="Event tools">
                {(["edit", "guests", "entry"] as const).map((tab) => (
                  <Link
                    key={tab}
                    to="/organizer"
                    search={{ event: id, view: tab }}
                    aria-current={view === tab ? "page" : undefined}
                  >
                    {{ edit: "Details", guests: "Attendees", entry: "Check-in" }[tab]}
                  </Link>
                ))}
              </nav>
            </>
          )}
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
            item && <Attendance key={view} entry={view === "entry"} item={item} refresh={setItem} />
          )}
        </>
      ) : (
        <>
          <div className="line">
            <fieldset className="switcher" aria-label="Filter events">
              {["All", "Published", "Draft", "Closed"].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={status === value}
                  onClick={() => setStatus(value)}
                >
                  {value}
                </button>
              ))}
            </fieldset>
            <Button
              size="lg"
              onClick={() => navigate({ to: "/organizer", search: { view: "new" } })}
            >
              <IconPlus aria-hidden />
              Create event
            </Button>
          </div>
          {!list.length ? (
            <div className="empty">
              <IconTicket size={40} aria-hidden />
              <h2>Your first event starts here</h2>
              <p>Create a draft, then publish it when you're ready.</p>
            </div>
          ) : (
            <div className="eventList">
              {list
                .filter((e) => status === "All" || e.status === status.toUpperCase())
                .map((event) => (
                  <article className="eventRow" key={event.eventId}>
                    <Link
                      className="manage"
                      to="/organizer"
                      search={{ event: event.eventId, view: "edit" }}
                    >
                      <Banner event={event} lazy />
                      <div>
                        <h2>{event.title}</h2>
                        <Metadata event={event} />
                      </div>
                    </Link>
                    <Counts item={event} />
                    {event.status === "DRAFT" ? (
                      <Link
                        className="shortcut"
                        to="/organizer"
                        search={{ event: event.eventId, view: "edit" }}
                      >
                        Edit draft
                      </Link>
                    ) : (
                      <Link
                        className="shortcut"
                        to="/organizer"
                        search={{ event: event.eventId, view: "entry" }}
                      >
                        <IconScan aria-hidden size={19} />
                        Check-in
                      </Link>
                    )}
                  </article>
                ))}
              {status !== "All" && !list.some((e) => e.status === status.toUpperCase()) && (
                <p role="status">No {status.toLowerCase()} events.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
export function Counts({ item }: { item: ManagedEvent }) {
  return (
    <div className="counts">
      <span className={`state ${item.status}`}>{item.status.toLowerCase()}</span>
      <span className="stat">{item.registeredCount} registered</span>
      <span>{item.checkedInCount} checked in</span>
      <span>{item.capacity - item.registeredCount} left</span>
      <progress aria-label="Spots reserved" value={item.registeredCount} max={item.capacity} />
    </div>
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
    <section className="editor">
      <div>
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
          <fieldset disabled={pending || closed}>
            <legend className="visuallyHidden">Event details</legend>
            <Input
              label="Event title"
              name="title"
              required
              maxLength={140}
              defaultValue={item?.title}
            />
            <label>
              Description
              <textarea
                name="description"
                required
                maxLength={5000}
                rows={5}
                defaultValue={item?.description}
              />
            </label>
            <Input name="venue" label="Venue" required maxLength={240} defaultValue={item?.venue} />
            <div className="dates">
              <Input
                label="Start (MYT)"
                type="datetime-local"
                name="start"
                required
                defaultValue={localTime(item?.startsAt)}
              />
              <Input
                label="End (MYT)"
                type="datetime-local"
                name="end"
                required
                defaultValue={localTime(item?.endsAt)}
              />
            </div>
            <Input
              label="Capacity"
              type="number"
              name="capacity"
              min={Math.max(1, item?.registeredCount ?? 0)}
              required
              defaultValue={item?.capacity}
            />
            {!closed && (
              <div className="actions">
                <Button loading={pending} type="submit" value="save">
                  {item ? "Save changes" : "Save draft"}
                </Button>
                {item?.status === "DRAFT" && (
                  <Button variant="secondary" type="submit" value="publish">
                    Publish event
                  </Button>
                )}
                {item?.status === "PUBLISHED" && (
                  <Button variant="danger" type="submit" value="close">
                    Close registration
                  </Button>
                )}
              </div>
            )}
          </fieldset>
        </form>
        {error && (
          <p role="alert">
            {error}{" "}
            <Button variant="ghost" onClick={() => location.reload()}>
              Reload
            </Button>
          </p>
        )}
        <p role="status">{message}</p>
      </div>
      {item && !closed ? (
        <BannerForm item={item} saved={saved} />
      ) : closed ? (
        <aside>
          <h2>Registration closed</h2>
          <p>You can still check in guests and export attendance.</p>
        </aside>
      ) : (
        <aside>
          <h2>Before you publish</h2>
          <p>Save your draft to add a banner. Only you can see it until you publish.</p>
        </aside>
      )}
    </section>
  );
}
