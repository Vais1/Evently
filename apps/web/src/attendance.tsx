import { useState, useEffect, useRef } from "react";
import { Input, Button } from "@evently/ui";
import type { Admission, Attendee, ManagedEvent } from "@evently/shared";
import { Link } from "@tanstack/react-router";
import IconRefresh from "@tabler/icons-react/icons/IconRefresh";
import IconQrcode from "@tabler/icons-react/icons/IconQrcode";
import IconPhoto from "@tabler/icons-react/icons/IconPhoto";
import IconScan from "@tabler/icons-react/icons/IconScan";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import { request, failure } from "./organizer-api";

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
    <aside>
      <h2>Event banner</h2>
      {preview || item.bannerUrl ? (
        <img
          alt={preview ? "Banner preview" : "Current event banner"}
          className="banner"
          src={preview || item.bannerUrl}
        />
      ) : (
        <div className="placeholder">
          <IconPhoto size={38} aria-hidden />
          Add an event image
        </div>
      )}
      <form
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
        <label>
          JPEG or PNG, up to 5 MiB
          <input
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
        <Button type="submit" variant="secondary" loading={busy} disabled={!file}>
          Upload banner
        </Button>
        {error && <p role="alert">{error}</p>}
        <span role="status">{message}</span>
      </form>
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
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const scan = useRef(0);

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
  async function check(body: { ticketCode: string } | { registrationId: string }) {
    if (lock.current) return;
    lock.current = true;
    const expected = ++scan.current;
    setBusy(true);
    setError("");
    setMessage("");
    setCamera(false);
    setWorking("check");
    try {
      const receipt = await request<Admission>(`${base}/check-ins`, body);
      setCode("");
      refresh({ ...item, checkedInCount: Math.min(item.capacity, item.checkedInCount + 1) });
      setMessage(`${receipt.attendeeName} · Checked in successfully.`);
      if ("registrationId" in body)
        setRows((old) =>
          old?.map((row) =>
            row.registrationId === body.registrationId
              ? { ...row, status: "CHECKED_IN", checkedInAt: receipt.checkedInAt }
              : row,
          ),
        );
    } catch (err) {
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
          (result) => {
            if (!live || lock.current) return;
            scanner?.stop();
            void handleScan.current({ ticketCode: result.data });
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
    <section className="tool">
      <div className="line">
        <h2>{entry ? "Check in a guest" : "Guest list"}</h2>
        {!entry && (
          <div className="actions">
            <Button
              variant="secondary"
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
      {message && (
        <p className="result" role="status">
          {message}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {entry ? (
        <div className="entry">
          <div className="scanner">
            {!camera && (
              <>
                <IconQrcode size={64} stroke={1.45} aria-hidden />
                <p>Allow camera access to scan a QR ticket.</p>
              </>
            )}
            {camera && <video muted playsInline ref={video} aria-label="QR scanner" />}
            <Button
              variant="secondary"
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
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void check({ ticketCode: code });
            }}
          >
            <Input
              label="Ticket code"
              ref={field}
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
            <small>
              Lost ticket?{" "}
              <Link to="/organizer" search={{ event: item.eventId, view: "guests" }}>
                Find the guest
              </Link>{" "}
              and verify their identity.
            </small>
          </form>
        </div>
      ) : (
        <>
          <div className="line guestFilters">
            <Input
              label="Find a guest"
              type="search"
              placeholder="Name or email"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <fieldset className="switcher" aria-label="Attendance filter">
              {["All", "Waiting", "Checked in"].map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={attendance === option}
                  onClick={() => setAttendance(option)}
                >
                  {option}
                </button>
              ))}
            </fieldset>
          </div>
          {rows && rows.length > 0 && (
            <small role="status">
              {matches?.length} of {rows.length} attendees · Export includes all attendees
            </small>
          )}
          {!rows && !error && <p role="status">Loading attendees…</p>}
          {matches?.length === 0 && (
            <p>
              {rows?.length
                ? "No matching attendees."
                : "No registrations yet. New registrations may take a moment to appear."}
            </p>
          )}
          <ul className="people">
            {matches?.map((row) => (
              <li key={row.registrationId}>
                <div>
                  <strong>{row.attendeeName}</strong>
                  <br />
                  {row.email}
                  <br />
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
                  <span className="available">
                    Checked in{" "}
                    {row.checkedInAt &&
                      new Date(row.checkedInAt).toLocaleTimeString("en-GB", {
                        timeZone: "Asia/Kuala_Lumpur",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                  </span>
                ) : (
                  <Button
                    variant="secondary"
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
        </>
      )}
    </section>
  );
}
