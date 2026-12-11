# Testing and submission evidence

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
