import { useId, useState } from "react";
import { DatePicker } from "panelui-web/date-picker";
import { TimePicker } from "panelui-web/time-picker";
import IconCalendarFilled from "@tabler/icons-react/icons/IconCalendarFilled";
import IconClockFilled from "@tabler/icons-react/icons/IconClockFilled";

// Form values are Malaysia wall-clock strings, so the browser's own time zone never shifts them.
const pad = (n: number) => String(n).padStart(2, "0");
const toDay = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};
const fromDay = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dayName = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function DateTimeField({
  id: given,
  label,
  date,
  time,
  onDate,
  onTime,
  earliest,
  disabled,
  error,
}: {
  id?: string;
  label: string;
  date: string;
  time: string;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
  earliest?: string;
  disabled?: boolean;
  error?: string;
}) {
  const own = useId();
  const id = given ?? own;
  const [open, setOpen] = useState(false);
  const value = toDay(date);
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-sm font-medium">{label} (MYT)</legend>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <DatePicker
          open={open}
          onOpenChange={setOpen}
          value={value}
          onValueChange={(next) => {
            if (next instanceof Date) onDate(fromDay(next));
            setOpen(false);
          }}
          min={earliest ? (toDay(earliest) ?? undefined) : undefined}
          weekStartsOn={1}
        >
          <DatePicker.Trigger
            id={id}
            disabled={disabled}
            aria-label={`${label} date${value ? `, ${dayName.format(value)}` : ""}`}
            className="flex h-11 w-full min-w-0 items-center justify-start gap-2 rounded-lg border border-input bg-card px-3 text-sm aria-expanded:border-ring disabled:opacity-60"
          >
            <IconCalendarFilled aria-hidden className="size-4 shrink-0 text-primary" />
            <span className={`truncate ${value ? "" : "text-muted-foreground"}`}>
              {value ? dayName.format(value) : "Pick a date"}
            </span>
          </DatePicker.Trigger>
          <DatePicker.Content side="bottom" align="start">
            <DatePicker.Panel />
          </DatePicker.Content>
        </DatePicker>
        <TimePicker value={time || null} onValueChange={onTime}>
          <div className="flex h-11 min-w-0 items-center rounded-lg border border-input bg-card pl-3 focus-within:border-ring">
            <IconClockFilled aria-hidden className="size-4 shrink-0 text-primary" />
            <TimePicker.Field
              aria-label={`${label} time`}
              disabled={disabled}
              className="h-9 w-full min-w-0 border-0 bg-transparent px-2 shadow-none ring-0 [&>svg]:hidden"
            >
              <TimePicker.Trigger
                disabled={disabled}
                aria-label={`Choose ${label} time`}
                className="size-8"
              />
            </TimePicker.Field>
          </div>
          <TimePicker.Content side="bottom" align="end">
            <TimePicker.Wheel />
          </TimePicker.Content>
        </TimePicker>
      </div>
      {error && (
        <p id={`${id}-error`} tabIndex={-1} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: <meter> cannot be styled consistently across browsers
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value} of ${max}`}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full origin-left rounded-full bg-primary transition-transform duration-(--duration-considered) ease-(--ease-standard)"
        style={{ transform: `scaleX(${max ? Math.min(1, value / max) : 0})` }}
      />
    </div>
  );
}
