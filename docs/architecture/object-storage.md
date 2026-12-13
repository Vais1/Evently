# Amazon S3 object storage

## Bucket purpose

One private S3 general-purpose bucket stores event banners, attendance CSV exports, logical backups and versioned application release artifacts. Event records store object keys, not file bytes.

## Prefixes

| Prefix | Contents | Access |
|---|---|---|
| `banners/{eventId}/` | Validated JPEG/PNG event banners, maximum 5 MiB | Organizer upload; published-event display through short-lived signed URLs |
| `exports/{eventId}/` | CSV attendance reports | Organizer-only short-lived presigned downloads |
| `backups/{timestamp}/` | Compressed logical DynamoDB backup | Restricted backup/restore process |
| `releases/{version}/` | Versioned application release artifacts | EC2 launch role read-only |

## Implementation

Hono accepts raw JPEG and PNG requests with a 5 MiB cap. Sharp limits decoding to 16 megapixels and re-encodes validated content without metadata. Successful objects use SSE-S3. Signed reads and CSV downloads expire after 300 seconds. Banner replacement stores a new random key. After an ambiguous metadata error, a consistent read can confirm the upload. Only a definitive conditional failure permits cleanup of an unreferenced new object. Reconcile uncertain writes before removal. Previously published versions are retained to avoid breaking outstanding links. Review retention before production removal.

## Upload flow

1. Organizer requests banner upload through Hono.
2. Hono verifies session, allowlist and event ownership.
3. Hono validates file type and size.
4. Hono generates the S3 object key; the client cannot choose an arbitrary key.
5. Hono uploads the object using the EC2 role.
6. Hono updates the event's `bannerKey` in DynamoDB.
7. If the metadata update fails, clean up the new object when safe and return an error.
8. Do not show upload success until both the S3 write and metadata update succeed.

## Export flow

1. Organizer requests an export for an owned event.
2. Hono queries attendee registrations through GSI1.
3. Hono builds a CSV with attendee name, email, registration time, ticket status and check-in time.
4. Escape spreadsheet formula prefixes to prevent CSV formula injection.
5. Upload the CSV to `exports/{eventId}/`.
6. Return a short-lived presigned download URL to the authorized organizer.

## Security

- Enable all S3 Block Public Access settings.
- Use default SSE-S3 encryption.
- Deny requests where `aws:SecureTransport` is false.
- Use least-privilege EC2 role permissions scoped to required bucket prefixes.
- Do not expose bucket credentials or make the bucket public.
- Do not log presigned URLs or private object keys.
- Apply a 30-day lifecycle to temporary exports and old logical backups.
- Retain banners while their event remains active.
- Restrict release artifact reads to the EC2 launch/runtime role as required.

## Backup and restore

The project uses a logical backup, not point-in-time recovery:
1. Pause registration writes for the backup window.
2. Read `EventlyData` in pages.
3. Write compressed JSON to `backups/{timestamp}/`.
4. Validate unique keys, logical relationships, claims and counters before writing to an empty temporary test table.
5. Compare item counts and representative records.
6. Delete the temporary table after verification and approval.

Do not claim this is a managed PITR strategy.
