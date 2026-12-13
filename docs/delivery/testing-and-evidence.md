# Testing and submission evidence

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
| Backup | [Local drill](../../apps/api/src/backup.test.ts) compressed three records, restored into an empty disposable table, compared every record, rejected production and nonempty targets, truncated data, duplicate records and a mismatched claim, then admitted the restored ticket. S3 upload and retrieval remain untested against AWS. |

### Deployment gates

The native workspace and transaction checks cover Milestones 1–2. Milestones 3–6 have local end-to-end coverage with the boundaries described above. For Milestone 7, the existing US$9.20 scheduled estimate is US$10.80 below the US$20 cap by arithmetic only. No current price quote, available credit or real Terraform plan was verified. Obtain the actual account-specific plan, check LL-1 through LL-4 and reprice before any deployment decision. Milestone 8 remains a separate live phase.

These observations do not establish Google consent, live IAM, physical camera behaviour, screen reader compatibility, Linux service startup, a real Terraform plan, AWS deployment, scaling, recovery, pricing or actual spend. Keep the submission checklist below tied to separately collected evidence.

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
- [ ] Organizer sign-in and dashboard.
- [ ] Event creation/edit/publish/close.
- [ ] Successful guest registration and QR ticket.
- [ ] Duplicate and full-event rejection.
- [ ] QR check-in and repeated-scan rejection.
- [ ] Manual check-in fallback.
- [ ] Banner upload and CSV export.
- [ ] EC2 instance IDs, types, AZs and instance profile.
- [ ] ALB listeners, target groups and healthy target counts.
- [ ] ASG configuration, scaling policy and activity history.
- [ ] S3 private access settings and sample objects.
- [ ] DynamoDB table keys, GSIs and sample records.
- [ ] IAM policies and Security Group rules.
- [ ] CloudWatch graphs, alarms and log streams.
- [ ] EC2-originated S3 and DynamoDB read/write validation.
- [ ] Instance replacement evidence.
- [ ] Scale-out and scale-in evidence.
- [ ] Backup restore evidence.
- [ ] Actual AWS cost record.
- [ ] Git commit history and individual contribution evidence.
- [ ] AI-use disclosure.

Only tick an item after the evidence exists.
