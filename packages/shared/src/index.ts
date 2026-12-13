export type Health = { ok: true };
export type EventFields = {
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
};
export type PublicEvent = EventFields & {
  eventId: string;
  registeredCount: number;
  bannerUrl?: string;
};
export type Guest = { name: string; email: string };
export type Ticket = {
  registrationId: string;
  ticketCode: string;
  qrPayload: string;
  event: Pick<PublicEvent, "eventId" | "title" | "venue" | "startsAt" | "endsAt">;
};
export type ApiError = { error: { code: string; message: string; requestId: string } };
export function validate({ name, email }: Guest) {
  return {
    name:
      !name.trim() || name.trim().length > 100 || /[\r\n]/.test(name)
        ? "Enter your name (up to 100 characters)."
        : undefined,
    email:
      email.trim().length > 254 ||
      !/^([a-z0-9_+%'!-]+\.)*[a-z0-9_+%'!-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
        email.trim(),
      )
        ? "Enter a valid email address."
        : undefined,
  };
}

export type ManagedEvent = PublicEvent & {
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  checkedInCount: number;
  version: number;
};
export type Attendee = {
  registrationId: string;
  attendeeName: string;
  email: string;
  registeredAt: string;
  status: "REGISTERED" | "CHECKED_IN";
  checkedInAt?: string;
};

export type Admission = Pick<Attendee, "registrationId" | "attendeeName"> & {
  status: "CHECKED_IN";
  checkedInAt: string;
};
