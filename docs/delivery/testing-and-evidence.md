# Testing and submission evidence

## Reliability review · 18 December 2026

The group report draft (Evently-Technical-Report-18-Dec-2026.docx, stored outside the repository) separates historical AWS evidence from this local review. Word opened it as eight pages with five figures.

- Both Chromium journeys failed on the original build when a registration response was dropped after commit and a QR remained visible during a delayed manual check. Both passed after the fixes, including stale counts and guest rows. Google and S3 boundaries were isolated.
- Production builds, formatting, lint, type checking and 12 Node tests passed. DynamoDB Local verified identical retry at capacity, rejection of a different key and rejection after admission.
- Chrome opened the physical webcam at 640 × 480. Only synthetic video carried a QR through the scanner. Physical ticket presentation remains pending.
- [Offline rollout simulation](../../scripts/aws/Test-EventlyRollback.ps1) passed with an unhealthy second API target and stale healthy IDs. No AWS writes were attempted.
- The root, organizer, web health, API health and public events endpoints returned 503. Lab identity inspection returned ExpiredToken. The outage cause and current fleet state remain unverified.

## Local acceptance review · 14 December 2026

Environment: Windows, Node 24.21.0, pnpm 10.18.0, Python 3.12, Amazon Corretto 21 and native DynamoDB Local 3.3.1. Tests use random local tables and synthetic records. See [commands](../../AGENTS.md#commands).

| Area | Observed result |
|---|---|
| Foundation | Frozen install, seed, formatting, lint, typecheck, shared JS compilation, API and web builds passed. Biome checks 37 files, excluding generated routes and vendor code. Both production Node entrypoints returned 200 on their independent health routes using isolated ports, synthetic auth settings and local storage. Event list SSR, detail, organizer shell and a static SVG returned 200. |
| Node tests | Eleven passed. [HTTP tests](../../apps/api/src/app.test.ts) check validation, conflict responses, public field projection and redacted logs. [Concurrency tests](../../apps/api/src/repository.test.ts) observed one winner among 12 competing registrations, one success for three normalized-email variants, and one attendance increment from eight concurrent code and recovery attempts. The stored event, ticket and claim had no raw ticket. |
| Milestone 3 | [Chromium public journey](../../apps/api/public.spec.ts) passed against the built web server. Empty, invalid, duplicate, last-seat, full and closed states passed. Decoded both the rendered QR and the downloaded PNG to the manual code. The print view retained it. Search, empty matches, clearing filters and hiding full events passed. Reload cleared the one-time code. |
| Milestone 4 | [Session tests](../../apps/api/src/organizer.test.ts) used real Better Auth state and encrypted cookies with simulated Google token exchange and profile. Two independent instances accepted a shared session. Tests covered unauthenticated, unverified, denied, cross-owner, stale revision and wrong-origin requests. The browser intercepted the Google authorization URL and redirected back through the built server and Hono callback. Better Auth issued real cookies through that path. There was no browser cookie injection. Google consent, provider exchange and identity remained simulated. Secret rotation and expiry also rejected earlier cookies. |
| Milestone 5 | [Organizer Chromium journey](../../apps/api/organizer.spec.ts) passed draft creation, editing, invalid and valid upload, publication, registration, camera denial, QR decoding from a synthetic video feed, manual repeat detection, verified lost-ticket admission, attendee filtering, refresh, CSV download, closure and sign-out. The S3 SDK used a disposable loopback HTTP service. The test observed signed image and CSV requests with 300-second expiry. It exercised successful grouped manual entry, named scan feedback, lost-ticket admission, the waiting filter, unsaved-change protection, dashboard status filtering and removal of private content after allowlist revocation. [Storage tests](../../apps/api/src/storage.test.ts) checked size, decoding, ownership, stale replacement, cleanup after a failed metadata write, formula escaping and refusing to export stale index counts. |
| Milestone 6 | Two Chromium tests passed. Discovery, detail, dashboard, editor and check-in had no horizontal overflow at 320, 390, 768 and 1100 pixels. Public detail checks spanned 360–1440 pixels. Visual review covered desktop and mobile layouts. Browser tests check for uncaught page errors including hydration failures. Camera access is opt-in. Scanner loading is deferred. Client asset scan found no AWS SDK, server crypto import, Google secret field or internal API URL. Better Auth client code contains an environment getter name, not an embedded secret. |
| Milestone 7 | Terraform 1.17.3 and AWS provider 6.75.0 passed recursive format check, backend-disabled initialization and validation on both roots. Eight mock-provider plan tests passed covering storage name, baseline, unreviewed profile, single zone, invalid hostname, incorrect certificate account, release digest and wrong role. The bootstrap template passed bash syntax checking. Linux x64 release packaging produced an archive. The previous archive verified with 40,564 entries and 858 symbolic links. The rebuilt archive passed separate verification with 20,631 entries and 2,365 link targets (819 symbolic, 1,546 hard). All 46 application output files matched local builds. The Linux Node binary had an ELF header. No Amazon Linux runtime was exercised. |
| Backup | [Local drill](../../apps/api/src/backup.test.ts) compressed three records, restored into an empty disposable table, compared every record, rejected production and nonempty targets, truncated data, duplicate records and a mismatched claim, then admitted the restored ticket. The S3 upload and retrieval were later run against AWS (see the deployment review). |

The local results above do not establish physical camera behaviour or screen reader compatibility. Live results are recorded separately below.

## UI rebuild review · 14 December 2026

The web app was rebuilt on Panel UI Web with UI Arc motion rules (commit `91e6fdc`). Format check, lint, typecheck, 11 Node tests, both builds and both Chromium journeys passed. One test selector changed: the "Open spots only" checkbox is now located by role. Screens were reviewed at 1280 and 390 pixels. The live flow checks below ran against the earlier UI build.

A second pass on the same day changed door check-in, registration and organizer screens (commit `180c630`), and stopped listing or registering ended events (commit `bd5acb2`). Format check, lint, typecheck, 12 Node tests, both builds and both Chromium journeys passed.

## UI elevation review · 16 December 2026

Commits `fb835fa`, `7d0cb57` and `262e7ff` added a dark theme, time context (Live now, Today, Tomorrow), calendar export, duplicate event, a lead event on the home page, stronger field borders, 320 px layouts, and five Arc components beside Panel UI (file dropzone, number field, segmented control, confirm morph, copy button). Format check, lint, typecheck, both builds, 12 Node tests and both Chromium journeys passed, the journeys three times in a row on the final commit. The release archive builds and contains `motion`. The browser tests were changed on purpose where the UI changed: capacity starts at 50 and is a stepper, banner upload happens on selection with type and size checked in the browser, filters carry counts, closing registration is confirmed in place (the test repeats the press because the component ignores a press in its first 280 ms), and the calendar download is checked.

One real defect surfaced: twice the organizer journey failed because the editor re-applied unchanged saved values on mount and could overwrite a fast edit. It no longer writes when nothing changed, and six consecutive runs passed.

Checked by calculation: text roles are at least 4.5:1 in both themes and the field border is at least 3.2:1 (light) and 3.6:1 (dark). Checked by screenshot at 1280, 390 and 320 px in both themes: no horizontal overflow on any organizer or attendee screen.

Not verified: animations in motion (page transitions, sliding tabs, the live pulse), a real phone camera scan, importing the .ics file into a real calendar, screen reader behaviour, and the live site, which still runs release `r3`.

## Live deployment review · 14 December 2026

AWS Academy Learner Lab, `us-east-1`, https://evently.awaisg.dev. Release `r1-a7dcab8d` (archive SHA-256 begins `a7dcab8d`). Terraform applied the persistent stack, then the ephemeral stack (35 resources added). The load balancer was created at 17:37 UTC on 13 December (01:37 MYT on 14 December). All attendee data was synthetic. Times below are UTC+8.

| Area | Observed result |
|---|---|
| TLS and routing | HTTP returned 301 to HTTPS. `/`, `/healthz`, `/api/health`, `/api/events` and `/organizer` returned 200. Anonymous `/api/organizer/events` returned 401. |
| Organizer | Real Google sign-in with an allowlisted account reached the dashboard. Sign-out returned to the sign-in screen. Created an event with capacity 3, uploaded a banner (shown through a presigned URL), published and later closed it. After closing, the public list was empty and the event returned 404. |
| Registration | The UI registration issued a QR image and 26-character code. A case-variant duplicate email returned 409 `DUPLICATE_EMAIL`. A registration past capacity returned 409 `EVENT_FULL`. An extra body field returned 400. |
| Check-in and export | Manual code entry checked in once. A repeat reported "Already checked in" and the count stayed 1. The CSV downloaded through a presigned S3 URL, and a name beginning with `=` was escaped. **QR camera scanning was not tested live.** |
| S3 | Objects under `banners/`, `exports/` and `releases/`. Anonymous GET returned 403 for all. Exports use AES256 and expire after 30 days. |
| DynamoDB | `EventlyData` active, on-demand, deletion protection on, keys `pk`/`sk`, indexes `GSI1` and `GSI2`. Seven items: one event, three email claims, three tickets stored as hashes. No raw ticket. |
| Compute and network | Two `t3a.small` instances with `LabInstanceProfile`, IMDSv2 required, no key pair, in `10.20.1.0/24` (us-east-1a) and `10.20.2.0/24` (us-east-1b). Load balancer security group allows 80 and 443. Instance security group allows 3000 and 4000 only from it. No SSH rule, no NAT gateway. S3 and DynamoDB gateway endpoints available. |
| Load balancer and scaling config | 443 forwards with `ELBSecurityPolicy-TLS13-1-2-2021-06`, 80 redirects. Both target groups healthy. Group 2/2/3 with ELB health checks, 180 s grace and warm-up, target tracking at 50% CPU. |
| Monitoring | `/evently/web` and `/evently/api` log groups, 7-day retention, streams from both instances. 203 API log events held no ticket, presigned URL, cookie or attendee string. `evently-high-cpu` and `evently-unhealthy` alarms in OK state. Dashboard `evently` exists. |
| Instance replacement | 02:01:34 terminated one of two instances. A replacement launched in the same zone and both target groups had two healthy targets at 02:03:47 (130 s). Fourteen requests about 18 s apart all returned 200. Event, ticket and S3 data were unchanged. |
| Backup and restore | Seven items written to a compressed object under `backups/`, restored into a temporary table and compared independently: 7 source, 7 restored, 0 differences. The temporary table was deleted with owner approval. |
| Dynamic scaling | Started at 2. CPU load from 02:07:49; both instances read 100% from 02:09 to 02:15. The high-CPU alarm fired at 02:12:33 and Auto Scaling launched a third instance, healthy in both target groups by 02:15:45. Load stopped at 02:15:16. The low-CPU alarm fired at 02:31:34 and capacity returned to 2 about 16 minutes after the load stopped. Detailed monitoring was on only for this test and was confirmed off afterwards. |

### Release update

Release `r2-81b4655b` (the Panel UI rebuild) was applied with Terraform. The launch template and group updated, then `autoscaling:StartInstanceRefresh` was refused by an explicit service control policy deny. Both instances were instead replaced one at a time with [the server update script](../../scripts/aws/Update-EventlyServers.ps1): 02:34:36 to 02:38:53, each healthy before the next. All five public routes returned 200 afterwards. The organizer, registration and check-in flows were not repeated on `r2`.

Limitations:

- `LabRole` is shared and broad, and the lab does not allow creating roles. A least-privilege IAM denial test cannot pass here.
- No screenshots of the live pages or CloudWatch graphs were saved. Capture them for submission.
- Cost: the lab showed US$5.6 of US$50 used, which lags and includes instances that are not part of Evently. Evently is estimated at about US$0.09 per hour while running. No itemised AWS bill has been verified.

## Local automated tests

### Registration and data integrity

- Published event can be registered for.
- Draft, closed and full events reject registration.
- Duplicate normalized email for one event is rejected.
- Concurrent requests for the final seat produce exactly one success.
- Failed DynamoDB transaction leaves no partial registration.
- Ticket raw token is never persisted or logged.
- QR payload resolves to the issued ticket.

### Check-in

- Valid ticket transitions from `REGISTERED` to `CHECKED_IN`.
- Second scan returns already checked in.
- Counter increments exactly once.
- Invalid token is rejected.
- Ticket for another event is rejected.
- Organizer who does not own the event is denied.
- Manual code entry works without camera permission.

### Organizer and API security

- Unauthenticated organizer request is denied.
- Non-allowlisted Google identity is denied.
- Organizer A cannot access Organizer B's event.
- Request validation rejects malformed IDs, fields and uploads.
- Error responses do not expose stack traces or AWS internals.

### S3

- Valid JPEG/PNG banner up to 5 MiB uploads.
- Invalid format or oversized banner is rejected.
- Server generates object key.
- Banner metadata updates only after successful upload.
- Failed metadata update does not leave an untracked object.
- CSV export is stored in S3.
- Anonymous private-object access is denied.
- Presigned URL expires as configured.
- CSV formula prefixes are escaped.

## AWS integration tests

| Test | Action | Evidence |
|---|---|---|
| DynamoDB write | Create event/registration through Hono | API response, DynamoDB item and request log |
| DynamoDB read | Retrieve event through Hono | API response and log |
| S3 write | Upload banner or export CSV | S3 object and successful PutObject |
| S3 read | Read banner or download export | Authorized read or presigned download |
| IAM restriction | Attempt operation outside permitted table/prefix | AccessDenied and no data change |
| Private bucket | Attempt anonymous object access | Access denied |
| Health checks | Verify web and API target groups | Healthy target counts |
| ALB routing | Request page and `/api/*` route | Correct target group and response |

## Required infrastructure events

### Instance replacement

1. Confirm two healthy instances in different AZs.
2. Terminate one test instance.
3. Capture the unhealthy/removed target.
4. Capture ASG launch activity for the replacement.
5. Confirm the replacement becomes healthy.
6. Confirm the remaining instance served traffic during recovery.
7. Confirm existing event and ticket data remain available.

### Dynamic scaling

1. Record initial desired capacity of two.
2. Generate controlled CPU load.
3. Capture CloudWatch CPU metric and alarm state.
4. Capture target-tracking and ASG activity.
5. Verify scale-out to three.
6. Stop load and allow scale-in.
7. Verify capacity returns to two.

Do not leave load generators running after evidence is captured. Monitor T3a CPU credits.

## Backup and restore

- Export the DynamoDB table to a compressed logical backup in S3.
- Restore to a temporary table.
- Compare item count and representative records.
- Capture the result.
- Delete the temporary test table after approval.

This is a logical backup test, not point-in-time recovery.

## Week 16 evidence checklist

- [ ] Public event list and event details.
- [x] Organizer sign-in and dashboard.
- [x] Event creation/edit/publish/close.
- [x] Successful guest registration and QR ticket.
- [x] Duplicate and full-event rejection.
- [ ] QR check-in and repeated-scan rejection.
- [x] Manual check-in fallback.
- [x] Banner upload and CSV export.
- [x] EC2 instance IDs, types, AZs and instance profile.
- [x] ALB listeners, target groups and healthy target counts.
- [x] ASG configuration, scaling policy and activity history.
- [x] S3 private access settings and sample objects.
- [x] DynamoDB table keys, GSIs and sample records.
- [ ] IAM policies and Security Group rules.
- [ ] CloudWatch graphs, alarms and log streams.
- [x] EC2-originated S3 and DynamoDB read/write validation.
- [x] Instance replacement evidence.
- [x] Scale-out and scale-in evidence.
- [x] Backup restore evidence.
- [ ] Actual AWS cost record.
- [ ] Git commit history and individual contribution evidence.
- [ ] AI-use disclosure.

Only tick an item after the evidence exists. A tick means the result is recorded in this file, not that a submission screenshot has been taken.
