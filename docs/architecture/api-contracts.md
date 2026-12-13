# Hono API contracts

All application API routes use the `/api` prefix. Hono owns validation, authorization, business rules and AWS calls. The browser never accesses DynamoDB or S3 directly with AWS credentials.

## Health

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Hono target-group readiness |

The TanStack Start web process separately exposes `GET /healthz`.

## Public routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/events` | List published events |
| GET | `/api/events/:eventId` | Read a published event |
| POST | `/api/events/:eventId/registrations` | Guest registration and ticket issuance |

Public list and event-detail responses expose only published event fields. Do not return organizer-only metadata, private object keys or internal database attributes.

The list is a JSON array. Each public event includes `eventId`, title, description, venue, UTC start and end timestamps, capacity and registered count. Details return one object or 404 for an unavailable event. Registration accepts a JSON object of at most 4096 bytes with only name and email. Success returns 201 with `registrationId`, `ticketCode`, `qrPayload` and an event summary containing ID, title, venue and dates. Responses use `Cache-Control: no-store`. Conflicts return 409 with `EVENT_FULL`, `EVENT_CLOSED`, `DUPLICATE_EMAIL` or `CONFLICT` for an intervening edit.

## Authentication routes

| Method | Path | Purpose |
|---|---|---|
| ALL | `/api/auth/*` | Better Auth handler, including Google OAuth |

Mount Better Auth through Hono using the raw Web `Request` object. Confirm the configured Better Auth `basePath` matches the mounted route.

## Organizer routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/organizer/events` | List events owned by organizer |
| POST | `/api/organizer/events` | Create draft event |
| GET | `/api/organizer/events/:eventId` | Read owned event |
| PATCH | `/api/organizer/events/:eventId` | Update owned event |
| GET | `/api/organizer/events/:eventId/registrations` | List attendees and ticket states |
| POST | `/api/organizer/events/:eventId/check-ins` | Scan or manually submit ticket code |
| POST | `/api/organizer/events/:eventId/exports` | Generate and store CSV export |
| POST | `/api/organizer/events/:eventId/banner` | Validate and upload banner |

Every organizer route requires a valid organizer session, email allowlist membership and event ownership where an event ID is present.

## Registration request and result

Request fields:
- `name`: required attendee name.
- `email`: required email address.

Successful response contains the registration reference, event summary, human-readable ticket code and QR payload. The raw ticket token is returned only at issuance; never write it to logs or persist it in DynamoDB. A conflict response is returned for a duplicate email, full event or closed/unpublished event.

## Check-in request and result

The organizer submits the ticket code/token and event ID. The API hashes the token, verifies the event relationship and executes the atomic ticket/event counter transaction.

Results must distinguish:
- checked in now;
- already checked in;
- invalid or unknown ticket;
- ticket belongs to a different event;
- organizer is not authorized.

## Error response convention

Use one consistent error shape across routes:

```json
{
  "error": {
    "code": "EVENT_FULL",
    "message": "This event has reached capacity.",
    "requestId": "request-id"
  }
}
```

Validation errors may include safe field-level details. Never return stack traces, raw AWS errors, secrets, internal object keys or authorization details that help enumerate resources.

## API implementation rules

- Validate path parameters, query parameters and JSON bodies at the Hono boundary.
- Use consistent status codes and error codes.
- Enforce ownership in Hono, not only in the UI.
- Do not trust client-provided `organizerId`, object key, status or counter values.
- Use DynamoDB transactions for registration and check-in integrity.
- Add request IDs to structured logs.
- Never log raw ticket tokens, session cookies, OAuth tokens or presigned URLs.
