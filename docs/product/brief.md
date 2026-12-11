# Evently — project brief

## Product

Evently is a lightweight event registration and check-in platform for small events. It replaces spreadsheets and manual entry lists with published event pages, capacity-aware guest registration, QR tickets and organizer attendance reporting.

## Users

| User | Capabilities |
|---|---|
| Attendee | Browse published events, view event details, register with name/email, receive and save a QR ticket |
| Organizer | Sign in, create/edit/publish/close owned events, upload banners, view attendees and counts, scan or manually check in tickets, export CSV |

Attendees do not create accounts. Organizer access is restricted to a configured Google email allowlist.

## First-release functionality

1. Public event discovery and event details.
2. Organizer authentication and event management.
3. Guest registration with duplicate and capacity protection.
4. Unique ticket code and QR ticket.
5. Organizer QR scanner with manual ticket-code fallback.
6. Attendance totals and attendee list.
7. CSV export stored in S3.
8. Event banner upload stored in S3.

## Core acceptance conditions

- Only published events appear publicly.
- Full or closed events reject registrations.
- The same normalized email cannot register twice for the same event.
- Concurrent registration cannot exceed event capacity.
- Every accepted registration gets a unique ticket token.
- Only the organizer who owns an event can manage it or check tickets in.
- A ticket can be checked in once; repeat scans do not increment attendance again.
- Banner and export objects remain private in S3; authorized access uses short-lived signed URLs.
- A replacement EC2 instance can serve the application without local user files or session state.

## Explicit exclusions

Payments, refunds, paid ticket tiers, seat selection, email/SMS/WhatsApp/push notifications, attendee accounts, social profiles, waitlists, recurring events, calendar integration, native mobile apps, CDN, WAF, NAT Gateway, RDS, Lambda and managed cache.

## Non-functional requirements

- Two EC2 instances across at least two Availability Zones.
- ALB path routing and Auto Scaling.
- Stateless, replaceable application instances.
- Least-privilege IAM, restrictive Security Groups and HTTPS.
- CloudWatch metrics, logs and alarms.
- Responsive, accessible attendee and organizer flows.
- Demonstrable S3/DynamoDB connectivity, scaling and instance replacement.
- Cost target US$0–10 and hard ceiling US$20.
