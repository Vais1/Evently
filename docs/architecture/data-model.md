# DynamoDB data model

## Table

- Table: `EventlyData`
- Partition key: `pk` (String)
- Sort key: `sk` (String)
- Capacity mode: on-demand
- Table class: Standard
- Access: AWS SDK for JavaScript v3 from Hono using the EC2 instance profile

## Item types

| Item | `pk` | `sk` | Important attributes |
|---|---|---|---|
| Event | `EVENT#<eventId>` | `META` | `title`, `description`, `venue`, `startsAt`, `endsAt`, `capacity`, `registeredCount`, `checkedInCount`, `status`, `bannerKey`, `ownerId`, timestamps |
| Registration/ticket | `TICKET#<tokenHash>` | `META` | `eventId`, `registrationId`, `attendeeName`, `email`, `status`, `registeredAt`, `checkedInAt` |
| Email claim | `EVENT#<eventId>` | `EMAIL#<emailHash>` | `registrationId`, `createdAt` |

Event status values: `DRAFT`, `PUBLISHED`, `CLOSED`.  
Ticket status values: `REGISTERED`, `CHECKED_IN`.

## Global secondary indexes

| Index | Partition key | Sort key | Purpose |
|---|---|---|---|
| GSI1 | `PUBLIC#PUBLISHED` for event items; `EVENT#<eventId>` for registration items | `START#<time>#<eventId>` for events; `REG#<time>#<registrationId>` for registrations | Public event discovery and event attendee list |
| GSI2 | `ORGANIZER#<ownerId>` | `CREATED#<time>#<eventId>` | Organizer event list |

The index attributes are populated only when the item belongs in the relevant query. When an event is closed or unpublished, remove its public listing attributes. The string keys are `gsi1pk`, `gsi1sk`, `gsi2pk` and `gsi2sk`. Times are UTC ISO 8601 with milliseconds and a trailing Z. The UI displays Malaysia time. Event edits compare the stored version, owner and both counters before replacing metadata. This prevents a concurrent edit from losing registrations or check-ins.

GSIs are eventually consistent. Never use a GSI read as the authority for capacity, duplicate-registration or ticket-state decisions.

## Access patterns

| Operation | Key or index | Consistency |
|---|---|---|
| Read event / capacity | `GetItem` `EVENT#<eventId>` / `META` | Strong for critical reads |
| Public event listing | GSI1 `PUBLIC#PUBLISHED` / `START#<time>#<eventId>` | Eventual |
| Attendees for an event | GSI1 `EVENT#<eventId>` / `REG#<time>#<registrationId>` | Eventual |
| Organizer event listing | GSI2 `ORGANIZER#<ownerId>` / `CREATED#<time>#<eventId>` | Eventual |
| Ticket validation | `GetItem` `TICKET#<tokenHash>` / `META` | Strong |
| Prevent duplicate registration | Conditional `PutItem` on `EVENT#<eventId>` / `EMAIL#<emailHash>` | n/a (condition) |

If the registration response is lost, the organizer can locate the registration and verify the attendee at entry; check-in of a looked-up registration uses the same conditional update.

## Registration transaction

1. Validate event exists and is `PUBLISHED`.
2. Normalize attendee email consistently (trim and lowercase).
3. Generate a cryptographically random 128-bit ticket token.
4. Encode the token as 26 uppercase Crockford Base32 characters, left padded with zeros. Hash the exact ASCII code to lowercase SHA-256 hex. The same string is the QR payload and the manual-entry code. Compute the SHA-256 hash of the token for storage.
5. Submit one `TransactWriteItems` call:
   - Update the event item only if `status = PUBLISHED` and `registeredCount < capacity`; increment `registeredCount`.
   - Put the ticket item only if it does not already exist.
   - Put the event/email claim only if it does not already exist.
6. Return the ticket code and QR payload only after the transaction commits.
7. If any condition fails, return a clear conflict result (HTTP 409) and do not partially create a registration.

The event/email claim is the uniqueness guard. Do not rely on a prior read alone to prevent duplicates.

## Check-in transaction

1. Verify organizer session and event ownership.
2. Hash the submitted ticket token.
3. Perform a strongly consistent base-table `GetItem` for the ticket hash.
4. Confirm ticket belongs to the requested event.
5. Submit one `TransactWriteItems` call:
   - Update the ticket only if `status = REGISTERED` and it belongs to the expected event; set `status = CHECKED_IN` and `checkedInAt`.
   - Increment the event's `checkedInCount` only if the event owner matches the authenticated organizer.
6. If the transaction succeeds, return a checked-in confirmation.
7. If the ticket is already used, return an already-checked-in result without incrementing the counter.
8. If the ticket is missing or belongs to another event, return an invalid-ticket result.

## Data privacy

Store only attendee name, email, event reference, registration time and ticket status required for the event. Do not store payment data, identity-document numbers or unrelated profile information. Use synthetic attendee records in tests. Remove test records that are not part of the approved demo dataset and apply the agreed post-assessment retention plan.
