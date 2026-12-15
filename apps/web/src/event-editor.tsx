import { useEffect, useId, useRef, useState } from "react";
import { Badge } from "panelui-web/badge";
import { Button } from "panelui-web/button";
import { Field } from "panelui-web/field";
import { Frame } from "panelui-web/frame";
import { Textarea } from "panelui-web/textarea";
import type { ManagedEvent } from "@evently/shared";
import IconCircleCheckFilled from "@tabler/icons-react/icons/IconCircleCheckFilled";
import IconSendFilled from "@tabler/icons-react/icons/IconSendFilled";
import IconLockFilled from "@tabler/icons-react/icons/IconLockFilled";
import { ConfirmMorph } from "./arc/confirm-morph/confirm-morph";
import { FileDropzone } from "./arc/file-dropzone/file-dropzone";
import { NumberField } from "./arc/number-field/number-field";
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
    capacity: item ? String(item.capacity) : "50",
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

  async function commit(action: "save" | "publish" | "close"): Promise<boolean> {
    if (pending) return false;
    setMessage("");
    setError("");
    const issues = validate(values, Math.max(1, item?.registeredCount ?? 0));
    setErrors(issues);
    const first = (
      ["title", "description", "venue", "startDate", "endDate", "range", "capacity"] as const
    ).find((key) => issues[key]);
    if (first) {
      document.getElementById(`${formId}-${first}`)?.focus();
      return false;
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
      return true;
    } catch (e) {
      setError(failure(e));
      return false;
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
                floor={Math.max(1, item?.registeredCount ?? 0)}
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
  floor,
  onChange,
}: {
  id: string;
  value: string;
  floor: number;
  onChange: (value: string) => void;
}) {
  return (
    <div data-arc>
      <NumberField
        id={id}
        label="Capacity"
        size="lg"
        value={Math.max(floor, Number(value) || 0)}
        min={floor}
        max={999999}
        suffix={(n) => (n === 1 ? " spot" : " spots")}
        description="Registration stops when every spot is taken."
        limitHint={(edge, limit) =>
          edge === "min" && floor > 1
            ? `${limit} already registered`
            : `${edge === "min" ? "Min" : "Max"} ${limit}`
        }
        onValueChange={(next) => onChange(String(next))}
      />
    </div>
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
  commit: (action: "close") => Promise<boolean>;
}) {
  const status = item?.status ?? "NEW";
  const copy = {
    NEW: ["Not saved yet", "Save a draft first. Only you can see it until you publish."],
    DRAFT: ["Draft", "Only you can see this. Publish when the details and banner are ready."],
    PUBLISHED: [
      "Open for registration",
      "Guests can find this event and register. Closing is permanent. Check-in and exports keep working.",
    ],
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
          <div data-arc>
            <ConfirmMorph
              label="Close registration"
              icon={<IconLockFilled aria-hidden size={16} />}
              prompt="Close for good?"
              confirmLabel="Close"
              cancelLabel="Cancel"
              pendingLabel="Closing"
              doneLabel="Closed"
              disabled={pending}
              onConfirm={async () => {
                if (!(await commit("close"))) throw new Error("Could not close registration");
              }}
            />
          </div>
        )}
      </Frame.Panel>
    </Frame>
  );
}

function BannerCard({ item, saved }: { item: ManagedEvent; saved: (item: ManagedEvent) => void }) {
  return (
    <Frame variant="band">
      <Frame.Header>
        <Frame.Title as="h2">Banner</Frame.Title>
      </Frame.Header>
      <Frame.Panel className="grid gap-4 p-5">
        {item.bannerUrl && (
          <img
            alt="Current event banner"
            className="aspect-[20/11] w-full rounded-xl object-cover"
            src={item.bannerUrl}
          />
        )}
        <div data-arc>
          <FileDropzone
            accept="image/jpeg,image/png"
            multiple={false}
            maxFiles={1}
            maxSize={5242880}
            label={item.bannerUrl ? "Replace the banner" : "Add a banner"}
            description="Drop a JPEG or PNG here, or choose one."
            note="Up to 5 MB. It uploads straight away."
            onUpload={async (row, { onProgress }) => {
              if (!row.file) return;
              try {
                const updated = await request<ManagedEvent>(
                  `events/${item.eventId}/banner`,
                  row.file,
                  "POST",
                  item.version,
                );
                onProgress(100);
                remember(updated);
                saved(updated);
              } catch (err) {
                throw new Error(failure(err));
              }
            }}
          />
        </div>
      </Frame.Panel>
    </Frame>
  );
}
