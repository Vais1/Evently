import { useEffect, useId, useRef, useState } from "react";
import { AlertDialog } from "panelui-web/alert-dialog";
import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { Field } from "panelui-web/field";
import { Frame } from "panelui-web/frame";
import { Input } from "panelui-web/input";
import { Textarea } from "panelui-web/textarea";
import type { ManagedEvent } from "@evently/shared";
import IconCircleCheckFilled from "@tabler/icons-react/icons/IconCircleCheckFilled";
import IconCircleMinusFilled from "@tabler/icons-react/icons/IconCircleMinusFilled";
import IconPhotoFilled from "@tabler/icons-react/icons/IconPhotoFilled";
import IconCirclePlusFilled from "@tabler/icons-react/icons/IconCirclePlusFilled";
import IconSendFilled from "@tabler/icons-react/icons/IconSendFilled";
import IconLockFilled from "@tabler/icons-react/icons/IconLockFilled";
import { DateTimeField } from "./fields";
import { failure, request } from "./organizer-api";
import { remember } from "./organizer-ui";
import { unsaved } from "./shell";
import { Notice, TextField } from "./ui";

type Values = {
  title: string;
  description: string;
  venue: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  capacity: string;
};
type Errors = Partial<Record<keyof Values | "range", string>>;
const MYT = 8 * 3600000;
const split = (time?: string) => {
  const local = time ? new Date(Date.parse(time) + MYT).toISOString().slice(0, 16) : "T";
  const [date, clock] = local.split("T");
  return [date ?? "", clock ?? ""] as const;
};
function fromItem(item?: ManagedEvent): Values {
  const [startDate, startTime] = split(item?.startsAt);
  const [endDate, endTime] = split(item?.endsAt);
  return {
    title: item?.title ?? "",
    description: item?.description ?? "",
    venue: item?.venue ?? "",
    startDate,
    startTime,
    endDate,
    endTime,
    capacity: item ? String(item.capacity) : "",
  };
}
const moment = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`);
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

function validate(values: Values, floor: number): Errors {
  const errors: Errors = {};
  const text = (key: "title" | "description" | "venue", label: string, max: number) => {
    const value = values[key].trim();
    if (!value) errors[key] = `Enter ${label}.`;
    else if (value.length > max) errors[key] = `Keep ${label} under ${max} characters.`;
  };
  text("title", "a title", 140);
  text("description", "a description", 5000);
  text("venue", "a venue", 240);
  if (!values.startDate || !values.startTime) errors.startDate = "Choose when it starts.";
  if (!values.endDate || !values.endTime) errors.endDate = "Choose when it ends.";
  if (
    !errors.startDate &&
    !errors.endDate &&
    !(moment(values.endDate, values.endTime) > moment(values.startDate, values.startTime))
  )
    errors.range = "End time must follow start time.";
  const capacity = Number(values.capacity);
  if (!values.capacity.trim() || !Number.isInteger(capacity) || capacity < 1)
    errors.capacity = "Enter a whole number of spots, at least 1.";
  else if (capacity < floor)
    errors.capacity = `${floor} ${floor === 1 ? "person has" : "people have"} already registered, so keep at least ${floor}.`;
  return errors;
}

/** A duplicate keeps what stays the same between events and asks for new dates. */
function fromTemplate(template: ManagedEvent): Values {
  return {
    ...fromItem(template),
    title: `Copy of ${template.title}`.slice(0, 140),
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
  };
}

export function Editor({
  item,
  template,
  saved,
}: {
  item?: ManagedEvent;
  template?: ManagedEvent;
  saved: (item: ManagedEvent) => void;
}) {
  const formId = useId();
  const [values, setValues] = useState(() => (template ? fromTemplate(template) : fromItem(item)));
  const base = useRef(JSON.stringify(template ? fromItem() : values));
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const closed = item?.status === "CLOSED";
  const dirty = JSON.stringify(values) !== base.current;

  // Edits survive switching tabs, so only a real navigation away has anything to lose.
  useEffect(() => {
    unsaved.current = dirty;
  }, [dirty]);
  useEffect(
    () => () => {
      unsaved.current = false;
    },
    [],
  );
  // A change made elsewhere (a banner upload) refreshes the form only when nothing is being edited.
  useEffect(() => {
    if (!item || unsaved.current) return;
    const next = fromItem(item);
    const json = JSON.stringify(next);
    // Unchanged on mount and on every refresh that changes nothing here. Writing then could undo a keystroke.
    if (json === base.current) return;
    base.current = json;
    setValues(next);
  }, [item]);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined, range: undefined }));
    setMessage("");
    setError("");
  };
  const setStartDate = (date: string) =>
    setValues((old) => ({
      ...old,
      startDate: date,
      startTime: old.startTime || "09:00",
      // The end follows the start until the organizer sets it themselves.
      endDate: old.endDate && old.endDate >= date ? old.endDate : date,
      endTime: old.endTime || "11:00",
    }));

  async function commit(action: "save" | "publish" | "close") {
    if (pending) return;
    setMessage("");
    setError("");
    const issues = validate(values, Math.max(1, item?.registeredCount ?? 0));
    setErrors(issues);
    const first = (
      ["title", "description", "venue", "startDate", "endDate", "range", "capacity"] as const
    ).find((key) => issues[key]);
    if (first) {
      document.getElementById(`${formId}-${first}`)?.focus();
      return;
    }
    setPending(true);
    try {
      const fields = {
        title: values.title.trim(),
        venue: values.venue.trim(),
        description: values.description.trim(),
        capacity: Number(values.capacity),
        startsAt: moment(values.startDate, values.startTime).toISOString(),
        endsAt: moment(values.endDate, values.endTime).toISOString(),
      };
      const updated = await request<ManagedEvent>(
        item ? `events/${item.eventId}` : "events",
        item
          ? {
              ...fields,
              version: item.version,
              status:
                action === "publish" ? "PUBLISHED" : action === "close" ? "CLOSED" : item.status,
            }
          : fields,
        item ? "PATCH" : "POST",
      );
      remember(updated);
      base.current = JSON.stringify(values);
      unsaved.current = false;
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
  }

  return (
    <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Frame variant="band" className="min-w-0">
        <Frame.Panel>
          <form
            id={formId}
            noValidate
            className="grid gap-5 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const submitter = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
              void commit(submitter === "publish" ? "publish" : "save");
            }}
          >
            <fieldset disabled={pending || closed} className="grid min-w-0 gap-5">
              <legend className="sr-only">Event details</legend>
              <TextField
                id={`${formId}-title`}
                label="Event title"
                maxLength={140}
                value={values.title}
                error={errors.title}
                onChange={(e) => set("title", e.target.value)}
              />
              <Field invalid={Boolean(errors.description)}>
                <Field.Label>Description</Field.Label>
                <Textarea
                  id={`${formId}-description`}
                  maxLength={5000}
                  minRows={4}
                  value={values.description}
                  onChange={(e) => set("description", e.target.value)}
                />
                {errors.description && <Field.Error match>{errors.description}</Field.Error>}
              </Field>
              <TextField
                id={`${formId}-venue`}
                label="Venue"
                maxLength={240}
                value={values.venue}
                error={errors.venue}
                onChange={(e) => set("venue", e.target.value)}
              />
              <div className="grid gap-5">
                <DateTimeField
                  id={`${formId}-startDate`}
                  label="Start"
                  date={values.startDate}
                  time={values.startTime}
                  earliest={item ? undefined : today()}
                  error={errors.startDate}
                  onDate={setStartDate}
                  onTime={(time) => set("startTime", time)}
                />
                <DateTimeField
                  id={`${formId}-endDate`}
                  label="End"
                  date={values.endDate}
                  time={values.endTime}
                  earliest={values.startDate || undefined}
                  error={errors.endDate}
                  onDate={(date) => set("endDate", date)}
                  onTime={(time) => set("endTime", time)}
                />
              </div>
              {errors.range && (
                <p
                  id={`${formId}-range`}
                  tabIndex={-1}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errors.range}
                </p>
              )}
              <CapacityField
                id={`${formId}-capacity`}
                value={values.capacity}
                error={errors.capacity}
                onChange={(value) => set("capacity", value)}
              />
            </fieldset>
          </form>
          {(!closed || message) && (
            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-b-[inherit] border-t bg-card/95 p-4 backdrop-blur">
              <div className="min-h-6 text-sm" role="status">
                {message ? (
                  <span className="enter flex items-center gap-2 text-success">
                    <IconCircleCheckFilled aria-hidden className="size-5" />
                    {message}
                  </span>
                ) : (
                  dirty && (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span aria-hidden className="size-2 rounded-full bg-warning" />
                      Unsaved changes
                    </span>
                  )
                )}
              </div>
              {!closed && (
                <Button
                  size="lg"
                  form={formId}
                  type="submit"
                  value="save"
                  loading={pending}
                  variant={item?.status === "DRAFT" && !dirty ? "outline" : "default"}
                >
                  {item ? "Save changes" : "Save draft"}
                </Button>
              )}
            </div>
          )}
          {error && (
            <div className="p-4 pt-0">
              <Notice tone="destructive">
                {error}{" "}
                <Button variant="link" onClick={() => location.reload()}>
                  Reload
                </Button>
              </Notice>
            </div>
          )}
        </Frame.Panel>
      </Frame>
      <div className="grid min-w-0 gap-6">
        <Publishing item={item} formId={formId} pending={pending} commit={commit} />
        {item && !closed && <BannerCard item={item} saved={saved} />}
      </div>
    </section>
  );
}

function CapacityField({
  id,
  value,
  error,
  onChange,
}: {
  id: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const number = Number(value) || 0;
  const step = (by: number) => onChange(String(Math.max(1, number + by)));
  return (
    <Field invalid={Boolean(error)}>
      <Field.Label>Capacity</Field.Label>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="One fewer spot"
          onClick={() => step(-1)}
        >
          <IconCircleMinusFilled aria-hidden />
        </Button>
        <Input
          id={id}
          size="lg"
          inputMode="numeric"
          autoComplete="off"
          className="min-w-0 text-center tabular-nums"
          value={value}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="One more spot"
          onClick={() => step(1)}
        >
          <IconCirclePlusFilled aria-hidden />
        </Button>
      </div>
      {error ? (
        <Field.Error match>{error}</Field.Error>
      ) : (
        <Field.Description>Registration stops when every spot is taken.</Field.Description>
      )}
    </Field>
  );
}

/** Where the event is in its life, and the one step that moves it on. */
function Publishing({
  item,
  formId,
  pending,
  commit,
}: {
  item?: ManagedEvent;
  formId: string;
  pending: boolean;
  commit: (action: "close") => Promise<void>;
}) {
  const status = item?.status ?? "NEW";
  const copy = {
    NEW: ["Not saved yet", "Save a draft first. Only you can see it until you publish."],
    DRAFT: ["Draft", "Only you can see this. Publish when the details and banner are ready."],
    PUBLISHED: ["Open for registration", "Guests can find this event and register."],
    CLOSED: ["Registration closed", "You can still check in guests and export attendance."],
  }[status];
  return (
    <Frame variant="band">
      <Frame.Header>
        <Frame.Title as="h2">Publishing</Frame.Title>
        {item && (
          <Frame.Action>
            <Badge
              variant={
                status === "PUBLISHED" ? "success" : status === "DRAFT" ? "warning" : "secondary"
              }
              dot
            >
              {status === "PUBLISHED" ? "Published" : status === "DRAFT" ? "Draft" : "Closed"}
            </Badge>
          </Frame.Action>
        )}
      </Frame.Header>
      <Frame.Panel className="grid gap-4 p-5">
        <div className="grid gap-1">
          <p className="font-medium">{copy[0]}</p>
          <p className="text-sm text-muted-foreground">{copy[1]}</p>
        </div>
        {status === "DRAFT" && (
          <Button size="lg" form={formId} type="submit" value="publish" loading={pending}>
            <IconSendFilled aria-hidden />
            Publish event
          </Button>
        )}
        {status === "PUBLISHED" && (
          <AlertDialog>
            <AlertDialog.Trigger render={<Button size="lg" variant="outline" disabled={pending} />}>
              <IconLockFilled aria-hidden />
              Close registration
            </AlertDialog.Trigger>
            <AlertDialog.Content tone="destructive" size="sm">
              <AlertDialog.Title>Close registration?</AlertDialog.Title>
              <AlertDialog.Description>
                No one new can register, and it cannot be reopened. You can still check in guests
                who already have a ticket.
              </AlertDialog.Description>
              <AlertDialog.Footer>
                <AlertDialog.Cancel>Keep open</AlertDialog.Cancel>
                <AlertDialog.Action onClick={() => commit("close")}>
                  Close registration
                </AlertDialog.Action>
              </AlertDialog.Footer>
            </AlertDialog.Content>
          </AlertDialog>
        )}
      </Frame.Panel>
    </Frame>
  );
}

const FORMATS = ["image/jpeg", "image/png"];
function BannerCard({ item, saved }: { item: ManagedEvent; saved: (item: ManagedEvent) => void }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(next?: File) {
    setMessage("");
    setError("");
    if (next && (next.size > 5242880 || !FORMATS.includes(next.type))) {
      setError("Choose a JPEG or PNG up to 5 MiB.");
      setFile(undefined);
      return;
    }
    setFile(next);
  }
  const shown = preview || item.bannerUrl;
  return (
    <Frame variant="band">
      <Frame.Header>
        <Frame.Title as="h2">Banner</Frame.Title>
      </Frame.Header>
      <Frame.Panel className="grid gap-4 p-5">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: drag and drop is an extra; the Choose image button is the keyboard path */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!busy) choose(e.dataTransfer.files[0]);
          }}
          className={`relative grid aspect-[20/11] place-content-center justify-items-center gap-3 overflow-hidden rounded-xl border-2 border-dashed p-4 text-center transition-colors duration-(--duration-fast) ${over ? "border-primary bg-accent" : "bg-muted"}`}
        >
          <input
            ref={picker}
            className="sr-only"
            name="banner"
            type="file"
            tabIndex={-1}
            aria-hidden
            disabled={busy}
            accept="image/jpeg,image/png"
            onChange={(e) => choose(e.target.files?.[0])}
          />
          {shown && (
            <img
              alt={preview ? "Banner preview" : "Current event banner"}
              className="absolute inset-0 size-full object-cover"
              src={shown}
            />
          )}
          {!shown && (
            <>
              <IconPhotoFilled aria-hidden className="relative size-9 text-primary" />
              <p className="relative text-sm text-muted-foreground">
                Drop an image here. JPEG or PNG, up to 5 MiB.
              </p>
            </>
          )}
          <Button
            className="relative"
            variant={shown ? "secondary" : "outline"}
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            {shown ? "Replace image" : "Choose image"}
          </Button>
        </div>
        <Button
          size="lg"
          variant="outline"
          loading={busy}
          disabled={!file}
          onClick={async () => {
            if (!file || busy) return;
            setBusy(true);
            setError("");
            setMessage("");
            try {
              const updated = await request<ManagedEvent>(
                `events/${item.eventId}/banner`,
                file,
                "POST",
                item.version,
              );
              remember(updated);
              saved(updated);
              setFile(undefined);
              setMessage("Banner saved.");
            } catch (err) {
              setError(failure(err));
            } finally {
              setBusy(false);
            }
          }}
        >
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
      </Frame.Panel>
    </Frame>
  );
}
