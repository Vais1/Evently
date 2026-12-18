import { useCallback, useEffect, useRef, useState } from "react";
import { AlertDialog } from "panelui-web/alert-dialog";
import { Avatar } from "panelui-web/avatar";
import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { Input } from "panelui-web/input";
import type { Admission, Attendee, ManagedEvent } from "@evently/shared";
import IconAlertTriangleFilled from "@tabler/icons-react/icons/IconAlertTriangleFilled";
import IconCameraFilled from "@tabler/icons-react/icons/IconCameraFilled";
import IconCircleCheckFilled from "@tabler/icons-react/icons/IconCircleCheckFilled";
import IconCircleXFilled from "@tabler/icons-react/icons/IconCircleXFilled";
import IconDownloadFilled from "@tabler/icons-react/icons/IconDownloadFilled";
import IconSearchFilled from "@tabler/icons-react/icons/IconSearchFilled";
import IconTicketFilled from "@tabler/icons-react/icons/IconTicketFilled";
import IconUserFilled from "@tabler/icons-react/icons/IconUserFilled";
import SegmentedControl from "./arc/segmented-control/segmented-control";
import { RequestError, failure, request } from "./organizer-api";
import { Notice, TextField } from "./ui";

const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kuala_Lumpur",
});
const stamp = (value?: string) => (value ? clock.format(new Date(value)).toLowerCase() : "");

export type Outcome =
  | { kind: "idle" }
  | { kind: "entered"; name: string; id: number }
  | { kind: "already" | "error"; title: string; message: string; id: number };

/** Admits guests for one event. A scan and a button press share one lock, so nothing is counted twice. */
export function useAdmission(
  item: ManagedEvent,
  refresh: (item: ManagedEvent) => void,
  setRows: (update: (old?: Attendee[]) => Attendee[] | undefined) => void,
) {
  const base = `events/${item.eventId}`;
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const scan = useRef(0);
  const shown = useRef(0);
  useEffect(
    () => () => {
      scan.current++;
    },
    [],
  );
  const report = useCallback((next: Outcome) => {
    setOutcome(next);
    // One short buzz for "let them in", two for anything that needs a second look.
    if (navigator.userActivation?.hasBeenActive && next.kind !== "idle")
      navigator.vibrate?.(next.kind === "entered" ? 80 : [60, 80, 60]);
  }, []);
  const check = useCallback(
    async (
      body: { ticketCode: string } | { registrationId: string },
      onStart?: () => void,
    ): Promise<{ admitted: boolean; message?: string }> => {
      if (lock.current) return { admitted: false };
      lock.current = true;
      onStart?.();
      const expected = ++scan.current;
      const id = ++shown.current;
      setBusy(true);
      let result: { admitted: boolean; message?: string } = { admitted: false };
      try {
        const receipt = await request<Admission>(`${base}/check-ins`, body);
        result = { admitted: true };
        refresh({ ...item, checkedInCount: Math.min(item.capacity, item.checkedInCount + 1) });
        setRows((old) =>
          old?.map((row) =>
            row.registrationId === receipt.registrationId
              ? { ...row, status: "CHECKED_IN", checkedInAt: receipt.checkedInAt }
              : row,
          ),
        );
        report({ kind: "entered", name: receipt.attendeeName, id });
      } catch (err) {
        const already = err instanceof RequestError && err.code === "ALREADY_CHECKED_IN";
        result = { admitted: false, message: failure(err) };
        report({
          kind: already ? "already" : "error",
          title: already ? "Already checked in" : "Not checked in",
          message: failure(err),
          id,
        });
      } finally {
        // Count reconciliation must not block the next admission.
        void request<ManagedEvent>(base)
          .then((current) => {
            if (scan.current === expected) refresh(current);
          })
          .catch(() => undefined);
        lock.current = false;
        setBusy(false);
      }
      return result;
    },
    [base, item, refresh, setRows, report],
  );
  const fail = useCallback(
    (title: string, message: string) =>
      report({ kind: "error", title, message, id: ++shown.current }),
    [report],
  );
  const clear = useCallback(() => setOutcome({ kind: "idle" }), []);
  return { outcome, busy, check, fail, clear };
}

export function Guests({
  item,
  rows,
  error,
  reload,
  admission,
  goCheckIn,
}: {
  item: ManagedEvent;
  rows?: Attendee[];
  error: string;
  reload: () => Promise<void>;
  admission: ReturnType<typeof useAdmission>;
  goCheckIn: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [attendance, setAttendance] = useState("All");
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const needle = filter.trim().toLowerCase();
  const matches = rows
    ?.filter(
      (row) =>
        (attendance === "All" || (attendance === "Waiting") === (row.status === "REGISTERED")) &&
        `${row.attendeeName} ${row.email}`.toLowerCase().includes(needle),
    )
    // Whoever is still to arrive sits on top, so the desk never scrolls past checked-in guests.
    .sort((a, b) => Number(a.status === "CHECKED_IN") - Number(b.status === "CHECKED_IN"));
  const shownError = problem || error;
  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input.Group size="lg" className="w-full sm:w-80">
          <Input.Addon>
            <IconSearchFilled aria-hidden />
          </Input.Addon>
          <Input
            aria-label="Find a guest"
            type="search"
            placeholder="Find a guest"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </Input.Group>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            size="lg"
            loading={working === "refresh"}
            disabled={admission.busy || working === "export"}
            onClick={async () => {
              setProblem("");
              setMessage("");
              setWorking("refresh");
              await reload();
              setWorking("");
            }}
          >
            Refresh
          </Button>
          <Button
            size="lg"
            disabled={admission.busy || !rows?.length || working === "refresh"}
            loading={working === "export"}
            onClick={async () => {
              setWorking("export");
              setMessage("");
              setProblem("");
              try {
                const { url, count } = await request<{ url: string; count: number }>(
                  `events/${item.eventId}/exports`,
                  undefined,
                  "POST",
                );
                location.assign(url);
                setMessage(
                  `CSV prepared for ${count}${count === 1 ? " attendee." : " attendees."}`,
                );
              } catch (err) {
                setProblem(failure(err));
              } finally {
                setWorking("");
              }
            }}
          >
            <IconDownloadFilled aria-hidden />
            Export CSV
          </Button>
        </div>
      </div>
      <div data-arc className="max-w-md">
        <SegmentedControl
          label="Filter guests"
          fullWidth
          value={attendance}
          onValueChange={setAttendance}
          options={["All", "Waiting", "Checked in"].map((value) => ({
            value,
            label: value,
            accessory: rows && (
              <span className="tabular-nums text-muted-foreground max-[360px]:hidden">
                {
                  rows.filter(
                    (row) =>
                      value === "All" || (value === "Waiting") === (row.status === "REGISTERED"),
                  ).length
                }
              </span>
            ),
          }))}
        />
      </div>
      {message && <Notice tone="success">{message}</Notice>}
      {shownError && <Notice tone="destructive">{shownError}</Notice>}
      <div>
        {rows && (
          <p className="mb-2 text-sm text-muted-foreground tabular-nums">
            {matches?.length === rows.length
              ? `${rows.length} ${rows.length === 1 ? "guest" : "guests"}`
              : `${matches?.length ?? 0} of ${rows.length}`}
          </p>
        )}
        <div className="border-y">
          {!rows ? (
            <p role="status" className="p-6 text-muted-foreground">
              {error ? "Could not load the guest list." : "Loading guests…"}
            </p>
          ) : !rows.length ? (
            <div className="grid justify-items-center gap-2 p-10 text-center">
              <IconUserFilled aria-hidden className="size-8 text-muted-foreground" />
              <p className="font-medium">No one has registered yet</p>
              <p className="text-sm text-muted-foreground">
                Registrations appear here as soon as guests sign up.
              </p>
            </div>
          ) : !matches?.length ? (
            <p role="status" className="p-6 text-muted-foreground">
              No guests match.
            </p>
          ) : (
            <ul className="divide-y">
              {matches.map((row) => (
                <li
                  key={row.registrationId}
                  className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4"
                >
                  <Avatar name={row.attendeeName} />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-medium">{row.attendeeName}</p>
                    <p className="truncate text-sm text-muted-foreground">{row.email}</p>
                  </div>
                  {row.status === "CHECKED_IN" ? (
                    <Badge variant="success" dot>
                      Checked in {stamp(row.checkedInAt)}
                    </Badge>
                  ) : (
                    <AlertDialog>
                      <AlertDialog.Trigger
                        render={<Button variant="outline" size="lg" disabled={admission.busy} />}
                      >
                        Verify and check in
                      </AlertDialog.Trigger>
                      <AlertDialog.Content size="sm">
                        <AlertDialog.Title>Check in {row.attendeeName}?</AlertDialog.Title>
                        <AlertDialog.Description>
                          Confirm their name and {row.email} match before they go in.
                        </AlertDialog.Description>
                        <AlertDialog.Footer>
                          <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
                          <AlertDialog.Action
                            onClick={async () => {
                              const result = await admission.check({
                                registrationId: row.registrationId,
                              });
                              setProblem(result.message ?? "");
                            }}
                          >
                            Check in
                          </AlertDialog.Action>
                        </AlertDialog.Footer>
                      </AlertDialog.Content>
                    </AlertDialog>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {!!rows?.length && rows.some((row) => row.status === "REGISTERED") && (
        <p className="text-sm text-muted-foreground">
          Guests with their ticket go faster at{" "}
          <Button variant="link" onClick={goCheckIn}>
            Check-in
          </Button>
          .
        </p>
      )}
    </section>
  );
}

const VERDICT = {
  idle: {
    icon: IconTicketFilled,
    tone: "text-muted-foreground",
    title: "Ready for the next guest",
  },
  entered: { icon: IconCircleCheckFilled, tone: "text-success", title: "Checked in" },
  already: { icon: IconAlertTriangleFilled, tone: "text-warning", title: "Already checked in" },
  error: { icon: IconCircleXFilled, tone: "text-destructive", title: "Not checked in" },
} as const;

/** The answer to the last scan, large enough to read at arm's length. Words and shape carry it, not colour alone. */
function Verdict({ outcome }: { outcome: Outcome }) {
  const v = VERDICT[outcome.kind];
  const bad = outcome.kind === "already" || outcome.kind === "error";
  const Icon = v.icon;
  return (
    <div
      key={outcome.kind === "idle" ? "idle" : outcome.id}
      role={bad ? "alert" : "status"}
      className={`${outcome.kind === "idle" ? "" : "enter"} grid gap-3 rounded-2xl border bg-card p-5 ${
        outcome.kind === "entered"
          ? "border-success/40 bg-success/[0.07]"
          : outcome.kind === "already"
            ? "border-warning/50 bg-warning/[0.08]"
            : outcome.kind === "error"
              ? "border-destructive/40 bg-destructive/[0.06]"
              : ""
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon aria-hidden className={`size-10 shrink-0 ${v.tone}`} />
        <p className="text-2xl font-medium tracking-tight">
          {outcome.kind === "idle" ? v.title : outcome.kind === "entered" ? v.title : outcome.title}
        </p>
      </div>
      {outcome.kind === "idle" && (
        <p className="text-muted-foreground">Scan a QR ticket or type its code below.</p>
      )}
      {outcome.kind === "entered" && (
        <div className="grid gap-1">
          <div className="flex items-center gap-3">
            <Avatar name={outcome.name} size="lg" />
            <p className="text-xl font-medium">{outcome.name}</p>
          </div>
          <p className="text-muted-foreground">Checked in successfully. Let them in.</p>
        </div>
      )}
      {bad && <p className="text-pretty">{(outcome as { message: string }).message}</p>}
      {outcome.kind === "already" && (
        <p className="text-sm text-muted-foreground">
          Do not let a second person in on this ticket.
        </p>
      )}
    </div>
  );
}

export function CheckIn({
  item,
  rows,
  admission,
  findGuest,
}: {
  item: ManagedEvent;
  rows?: Attendee[];
  admission: ReturnType<typeof useAdmission>;
  findGuest: () => void;
}) {
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const seen = useRef({ code: "", at: 0 });
  const { check, fail, busy, outcome } = admission;
  // "/" jumps to the code field from anywhere on the tab, so a keyboard desk never reaches for the mouse.
  useEffect(() => {
    const jump = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, textarea, [contenteditable]");
      if (e.key !== "/" || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      field.current?.focus();
    };
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, []);
  const handleScan = useRef(check);
  useEffect(() => {
    handleScan.current = check;
  });
  useEffect(() => {
    if (!camera) return;
    let live = true;
    let scanner: import("qr-scanner").default | undefined;
    async function start() {
      try {
        const { default: QrScanner } = await import("qr-scanner");
        if (!live || !video.current) return;
        scanner = new QrScanner(
          video.current,
          ({ data }) => {
            if (!live) return;
            // The camera stays on, so ignore a ticket until it has been out of view.
            const at = Date.now();
            if (data === seen.current.code && at - seen.current.at < 4000) {
              seen.current.at = at;
              return;
            }
            void handleScan.current({ ticketCode: data }, () => {
              seen.current = { code: data, at };
            });
          },
          { preferredCamera: "environment", returnDetailedScanResult: true },
        );
        await scanner.start();
        if (!live) scanner.destroy();
      } catch {
        if (live) {
          setCamera(false);
          fail("Camera unavailable", "Camera unavailable. Enter the ticket code below.");
          field.current?.focus();
        }
      }
    }
    void start();
    return () => {
      live = false;
      scanner?.destroy();
    };
  }, [camera, fail]);
  const recent = rows
    ?.filter((row) => row.status === "CHECKED_IN")
    .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? ""))
    .slice(0, 5);
  return (
    <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="relative grid min-h-80 place-content-center justify-items-center gap-4 overflow-hidden rounded-3xl bg-foreground p-6 text-center text-background dark:border dark:bg-card dark:text-foreground max-lg:aspect-[4/5] max-sm:min-h-72 max-sm:aspect-auto lg:min-h-[30rem]">
        <span className="absolute top-4 left-4 z-10 rounded-full bg-background/90 px-3 py-1 text-sm font-medium text-foreground tabular-nums backdrop-blur">
          {item.checkedInCount} of {item.registeredCount} checked in
        </span>
        {camera ? (
          <>
            <video
              muted
              playsInline
              ref={video}
              aria-label="QR scanner"
              className="absolute inset-0 size-full object-cover"
            />
            <span
              aria-hidden
              className="absolute inset-[12%] rounded-3xl border-2 border-dashed border-background/70"
            />
          </>
        ) : (
          <>
            <IconCameraFilled aria-hidden className="size-14 opacity-90" />
            <p className="max-w-60 opacity-80">
              Point the camera at a guest's QR ticket. It checks them in on its own.
            </p>
          </>
        )}
        <Button
          className={camera ? "absolute bottom-4 z-10" : "relative"}
          variant={camera ? "secondary" : "default"}
          size="lg"
          disabled={busy}
          onClick={() => {
            admission.clear();
            setCamera(!camera);
          }}
        >
          <IconCameraFilled aria-hidden />
          {camera ? "Stop camera" : "Start camera"}
        </Button>
      </div>
      <div className="grid min-w-0 gap-5">
        <Verdict outcome={outcome} />
        <form
          className="grid gap-4 rounded-2xl border bg-card p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if ((await check({ ticketCode: code })).admitted) setCode("");
            requestAnimationFrame(() => {
              field.current?.focus();
              field.current?.select();
            });
          }}
        >
          <TextField
            label="Ticket code"
            ref={field}
            className="font-mono"
            value={code}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value)}
            description="26 characters from the ticket. Press / to jump here."
          />
          <Button type="submit" size="lg" loading={busy} disabled={!code.trim()}>
            Check in
          </Button>
          <p className="text-sm text-muted-foreground">
            Lost ticket?{" "}
            <Button variant="link" type="button" onClick={findGuest}>
              Find them in the guest list
            </Button>
          </p>
        </form>
        {!!recent?.length && (
          <div className="grid gap-1 rounded-2xl border bg-card p-5">
            <h2 className="mb-1 text-base">Recently checked in</h2>
            <ul className="grid gap-1">
              {recent.map((row) => (
                <li
                  key={row.registrationId}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="truncate">{row.attendeeName}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {stamp(row.checkedInAt)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
