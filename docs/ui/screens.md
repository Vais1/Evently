# Evently screen and interaction architecture

## Public attendee flow

`Event list → Event details → Registration → Ticket confirmation`

### Event list

- Show published events that have not ended. Search the title or venue and optionally limit results to open spots.
- Event card: banner, title, date/time, venue and availability.
- Loading, empty and error states.
- No organizer-only data.

### Event details

- Title, description, date/time, venue, banner and remaining capacity.
- Register action only when event is published and open.
- Clear closed/full state.

### Registration

- Name and email only.
- Inline validation.
- Prevent duplicate submits while pending.
- Clear full, closed and duplicate-email errors.
- Do not require attendee sign-in.

### Ticket confirmation

- QR payload and human-readable ticket code.
- Event details.
- Save a PNG containing event details, QR and code. Retain print and PDF controls.
- Explain that the attendee should keep the ticket for entry.
- Do not display or log the token in unrelated UI state or telemetry.

## Organizer workspace

`Google sign-in → Event dashboard → Event management / Attendees / Check-in / Export`

### Dashboard

- Owned event list with status filters and a direct check-in shortcut.
- Registration count, checked-in count and remaining capacity.
- Event status.
- Clear create-event action.
- Avoid charts unless they answer a real operational question.

### Event management

- Create and edit event title, description, venue, start/end time and capacity.
- Upload and replace a banner.
- Copy the public link of an open event.
- Save as draft, publish or close.
- Confirm destructive/irreversible actions.
- Display validation and save status.

### Attendee list

- Attendee name, email, registration time and ticket/check-in status.
- Search or filter only if it is useful for the small event workflow.
- Export CSV.
- Protect all data behind organizer ownership checks.

### Check-in

- Camera scanning over HTTPS.
- Explain camera permission.
- Display scan result immediately.
- Distinguish checked in, already used and invalid ticket.
- The camera stays on between guests; a ticket still in view is not read twice.
- Manual ticket-code entry when camera access is unavailable.
- Keep the interface optimized for quick entry at an event.

## Shared states

Every data-driven screen needs:
- Initial loading.
- Loaded with data.
- Loaded but empty.
- No search results.
- Recoverable request error.
- Permission denied/session expired.
- Pending action.
- Success.
- Validation/conflict error.

## Navigation

Guests can add an event to their calendar (an .ics file made in the browser) and share its link. An organizer can duplicate an event into a new draft that keeps the venue, description and capacity and asks for new dates. Keep the organizer shell compact. Use a clear event context and direct access to event management, attendees, check-in and export. Do not add unnecessary nested navigation or separate dashboards for every small feature.

## Operational feedback

Show the admitted guest’s name immediately after a successful scan or manual entry. Count refresh runs independently of the next admission. Attendees can be filtered by name, email and check-in status. Export covers the entire event and warns when registration totals have not propagated. Banner previews use local object URLs until saved.

## Responsive behaviour

- Public discovery and registration must work on mobile and desktop.
- Tables can become compact lists or use controlled horizontal scrolling on narrow screens.
- Scanner controls must remain usable on mobile browsers.
- Keep primary actions visible without relying on hover.
