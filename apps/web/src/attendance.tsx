import { useState, useEffect, useRef } from "react";
import { Alert } from "panelui-web/alert";
import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { Chip } from "panelui-web/chip";
import { Field } from "panelui-web/field";
import { Frame } from "panelui-web/frame";
import { Input } from "panelui-web/input";
import { Notice, TextField } from "./ui";
import type { Admission, Attendee, ManagedEvent } from "@evently/shared";
import { Link } from "@tanstack/react-router";
import IconRefresh from "@tabler/icons-react/icons/IconRefresh";
import IconQrcode from "@tabler/icons-react/icons/IconQrcode";
import IconPhoto from "@tabler/icons-react/icons/IconPhoto";
import IconScan from "@tabler/icons-react/icons/IconScan";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import { RequestError, request, failure } from "./organizer-api";

export function BannerForm({
  item,
  saved,
}: {
  item: ManagedEvent;
  saved: (item: ManagedEvent) => void;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return (
    <aside className="min-w-0">
      <Frame variant="band">
        <Frame.Header>
          <Frame.Title as="h2">Event banner</Frame.Title>
        </Frame.Header>
        <Frame.Panel className="grid gap-4 p-5">
          {preview || item.bannerUrl ? (
            <img
              alt={preview ? "Banner preview" : "Current event banner"}
              className="aspect-[20/11] w-full rounded-lg bg-muted object-cover"
              src={preview || item.bannerUrl}
            />
          ) : (
            <div className="grid aspect-[20/11] place-content-center justify-items-center gap-2 rounded-lg border border-dashed bg-accent text-sm text-primary">
              <IconPhoto size={36} aria-hidden />
              Add an event image
            </div>
          )}
          <form
            className="grid min-w-0 gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!file || busy) return;
              const form = e.currentTarget;
              setBusy(true);
              setError("");
              setMessage("");
              try {
                saved(
                  await request<ManagedEvent>(
                    `events/${item.eventId}/banner`,
                    file,
                    "POST",
                    item.version,
                  ),
                );
                form.reset();
                setFile(undefined);
                setMessage("Banner saved.");
              } catch (err) {
                setError(failure(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="grid min-w-0 gap-2 text-sm text-muted-foreground">
              JPEG or PNG, up to 5 MiB
              <input
                className="w-full min-w-0 text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-lg file:border file:border-input file:bg-background file:px-3 file:font-medium file:text-foreground"
                name="banner"
                type="file"
                required
                disabled={busy}
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  const next = e.target.files?.[0];
                  setMessage("");
                  setError("");
                  if (
                    next &&
                    (next.size > 5242880 || !["image/png", "image/jpeg"].includes(next.type))
                  ) {
                    setError("Choose a JPEG or PNG up to 5 MiB.");
                    setFile(undefined);
                    return;
                  }
                  setFile(next);
                }}
              />
            </label>
            <Button type="submit" size="lg" variant="outline" loading={busy} disabled={!file}>
              Upload banner
            </Button>
            {error && <Notice tone="destructive">{error}</Notice>}
            <div role="status">
              {message && (
                <Notice tone="success" role="none">
                  {message}
                </Notice>
              )}
            </div>
          </form>
        </Frame.Panel>
      </Frame>
    </aside>
  );
}

export function Attendance({
  item,
  entry,
  refresh,
}: {
  item: ManagedEvent;
  entry: boolean;
  refresh: (item: ManagedEvent) => void;
}) {
  const base = `events/${item.eventId}`;
  const [rows, setRows] = useState<Attendee[]>();
  const [filter, setFilter] = useState("");
  const [attendance, setAttendance] = useState("All");
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [admitted, setAdmitted] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const scan = useRef(0);
  const seen = useRef({ code: "", at: 0 });

  useEffect(() => {
    if (entry) return;
    let live = true;
    request<Attendee[]>(`${base}/registrations`)
      .then((data) => {
        if (live) setRows(data);
      })
      .catch((e) => {
        if (live) setError(failure(e));
      });
    return () => {
      live = false;
    };
  }, [base, entry]);
  async function check(body: { ticketCode: string } | { registrationId: string }, scanned = false) {
    if (lock.current) return;
    lock.current = true;
    const expected = ++scan.current;
    setBusy(true);
    setError("");
    setMessage("");
    setAdmitted("");
    setDuplicate(false);
    setWorking("check");
    try {
      const receipt = await request<Admission>(`${base}/check-ins`, body);
      setCode("");
      refresh({ ...item, checkedInCount: Math.min(item.capacity, item.checkedInCount + 1) });
      setAdmitted(receipt.attendeeName);
      setMessage("Checked in successfully.");
      if ("registrationId" in body)
        setRows((old) =>
          old?.map((row) =>
            row.registrationId === body.registrationId
              ? { ...row, status: "CHECKED_IN", checkedInAt: receipt.checkedInAt }
              : row,
          ),
        );
    } catch (err) {
      setDuplicate(err instanceof RequestError && err.code === "ALREADY_CHECKED_IN");
      setError(failure(err));
    } finally {
      // Count reconciliation must not block the next admission.
      void request<ManagedEvent>(base)
        .then((current) => {
          if (scan.current === expected) refresh(current);
        })
        .catch(() => {
          if (scan.current === expected)
            setError((prev) => prev || "Refresh to see the latest counts.");
        });
      setWorking("");
      lock.current = false;
      setBusy(false);
      // Focusing the field after a scan would open the phone keyboard over the camera.
      if (!scanned)
        requestAnimationFrame(() => {
          field.current?.focus();
          field.current?.select();
        });
    }
  }
  useEffect(
    () => () => {
      scan.current++;
    },
    [],
  );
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
            if (lock.current) return;
            seen.current = { code: data, at };
            void handleScan.current({ ticketCode: data }, true);
          },
          { preferredCamera: "environment", returnDetailedScanResult: true },
        );
        await scanner.start();
        if (!live) scanner.destroy();
      } catch {
        if (live) {
          setCamera(false);
          setError("Camera unavailable. Enter the ticket code below.");
          field.current?.focus();
        }
      }
    }
    void start();
    return () => {
      live = false;
      scanner?.destroy();
    };
  }, [camera]);
  const needle = filter.trim().toLowerCase();
  const matches = rows?.filter(
    (row) =>
      (attendance === "All" || (attendance === "Checked in") === (row.status === "CHECKED_IN")) &&
      `${row.attendeeName} ${row.email}`.toLowerCase().includes(needle),
  );

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{entry ? "Check in a guest" : "Guest list"}</h2>
        {!entry && (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              loading={working === "refresh"}
              disabled={busy || (!rows && !error)}
              onClick={async () => {
                setError("");
                setMessage("");
                setWorking("refresh");
                setBusy(true);
                try {
                  const [current, guests] = await Promise.all([
                    request<ManagedEvent>(base),
                    request<Attendee[]>(`${base}/registrations`),
                  ]);
                  refresh(current);
                  setRows(guests);
                } catch (err) {
                  setError(failure(err));
                } finally {
                  setWorking("");
                  setBusy(false);
                }
              }}
            >
              <IconRefresh aria-hidden />
              Refresh
            </Button>
            <Button
              disabled={busy || !rows?.length}
              loading={working === "export"}
              onClick={async () => {
                setWorking("export");
                setMessage("");
                setBusy(true);
                setError("");
                try {
                  const { url, count } = await request<{ url: string; count: number }>(
                    `${base}/exports`,
                    undefined,
                    "POST",
                  );
                  location.assign(url);
                  setMessage(
                    `CSV prepared for ${count}${count === 1 ? " attendee." : " attendees."}`,
                  );
                } catch (err) {
                  setError(failure(err));
                } finally {
                  setWorking("");
                  setBusy(false);
                }
              }}
            >
              <IconDownload aria-hidden />
              Export CSV
            </Button>
          </div>
        )}
      </div>
      {message &&
        (admitted ? (
          <Alert tone="success" variant="plain" className="enter">
            <Alert.Icon />
            <Alert.Title className="text-xl">{admitted}</Alert.Title>
            <Alert.Description className="text-base">{message}</Alert.Description>
          </Alert>
        ) : (
          <Notice tone="success">{message}</Notice>
        ))}
      {error && (
        <Alert tone={duplicate ? "warning" : "destructive"} variant="plain" className="enter">
          <Alert.Icon />
          <Alert.Description className="text-base">{error}</Alert.Description>
        </Alert>
      )}
      {entry ? (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Frame variant="band">
            <Frame.Panel className="grid place-content-center justify-items-center gap-4 bg-accent p-5 text-center text-primary md:min-h-72">
              {!camera && (
                <>
                  <IconQrcode size={56} stroke={1.45} aria-hidden className="max-sm:hidden" />
                  <p className="text-muted-foreground">Allow camera access to scan a QR ticket.</p>
                </>
              )}
              {camera && (
                <video
                  muted
                  playsInline
                  ref={video}
                  aria-label="QR scanner"
                  className="max-h-[43vh] w-full rounded-lg"
                />
              )}
              <Button
                variant="outline"
                size="lg"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setMessage("");
                  setCamera(!camera);
                }}
              >
                <IconScan aria-hidden />
                {camera ? "Stop camera" : "Start camera"}
              </Button>
            </Frame.Panel>
          </Frame>
          <Frame variant="band">
            <Frame.Panel className="p-5">
              <form
                className="grid gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void check({ ticketCode: code });
                }}
              >
                <TextField
                  label="Ticket code"
                  ref={field}
                  className="font-mono uppercase"
                  value={code}
                  disabled={busy}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setCode(e.target.value)}
                  description="26 characters from the ticket"
                />
                <Button type="submit" size="lg" loading={busy}>
                  Check in
                </Button>
                <p className="text-sm text-muted-foreground">
                  Lost ticket?{" "}
                  <Link
                    to="/organizer"
                    search={{ event: item.eventId, view: "guests" }}
                    className="underline underline-offset-4"
                  >
                    Find the guest
                  </Link>{" "}
                  and verify their identity.
                </p>
              </form>
            </Frame.Panel>
          </Frame>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Field className="max-w-sm">
              <Field.Label>Find a guest</Field.Label>
              <Input
                size="lg"
                type="search"
                placeholder="Name or email"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </Field>
            <Chip.Group
              multiple={false}
              value={[attendance]}
              onValueChange={(next) => next[0] && setAttendance(String(next[0]))}
              aria-label="Attendance filter"
            >
              {["All", "Waiting", "Checked in"].map((option) => (
                <Chip key={option} value={option} size="lg">
                  {option}
                </Chip>
              ))}
            </Chip.Group>
          </div>
          {rows && rows.length > 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              {matches?.length} of {rows.length} attendees · Export includes all attendees
            </p>
          )}
          {!rows && !error && (
            <p role="status" className="text-muted-foreground">
              Loading attendees…
            </p>
          )}
          {matches?.length === 0 && (
            <p className="text-muted-foreground">
              {rows?.length
                ? "No matching attendees."
                : "No registrations yet. New registrations may take a moment to appear."}
            </p>
          )}
          {!!matches?.length && (
            <Frame>
              <Frame.Header>
                <Frame.Title>Attendees</Frame.Title>
              </Frame.Header>
              <Frame.Panel>
                <ul className="divide-y">
                  {matches.map((row) => (
                    <li
                      key={row.registrationId}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 text-sm text-muted-foreground">
                        <strong className="block text-base font-medium text-foreground">
                          {row.attendeeName}
                        </strong>
                        <span className="block">{row.email}</span>
                        <small>
                          Registered{" "}
                          {new Date(row.registeredAt).toLocaleString("en-GB", {
                            timeZone: "Asia/Kuala_Lumpur",
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}{" "}
                          MYT
                        </small>
                      </div>
                      {row.status === "CHECKED_IN" ? (
                        <Badge variant="success" dot>
                          Checked in{" "}
                          {row.checkedInAt &&
                            new Date(row.checkedInAt).toLocaleTimeString("en-GB", {
                              timeZone: "Asia/Kuala_Lumpur",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                        </Badge>
                      ) : (
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Have you verified the identity of " +
                                  row.attendeeName +
                                  " (" +
                                  row.email +
                                  ")? Check them in without a ticket?",
                              )
                            )
                              void check({ registrationId: row.registrationId });
                          }}
                        >
                          Verify and check in
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </Frame.Panel>
            </Frame>
          )}
        </>
      )}
    </section>
  );
}
