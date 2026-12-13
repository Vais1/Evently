# Evently component map

This maps product responsibilities to component roles. It is not a command to install every component in either library.

## Public attendee experience

| Screen | Application components | UI foundation |
|---|---|---|
| Event list | `EventList`, `EventCard`, `EventStatus`, `EventAvailability` | UI Arc primitives; Tabler icons |
| Event details | `EventDetails`, `EventBanner`, `EventMetadata`, `RegistrationCallToAction` | UI Arc and Panel UI Web RangeMeter |
| Registration | `RegistrationForm`, `FieldError`, `CapacityNotice`, `SubmitState` | UI Arc form controls |
| Ticket | `TicketView`, `TicketCode`, `QRCodeDisplay`, `PrintTicketAction, SaveTicketImage` | UI Arc layout/actions; QR renderer selected after repo inspection |

## Organizer workspace

| Screen | Application components | UI foundation |
|---|---|---|
| Organizer shell | `OrganizerShell`, `OrganizerNavigation`, `AccountMenu` | UI Arc |
| Dashboard | `EventOverview`, `AttendanceSummary`, `EventList` | UI Arc; Panel UI Web only if a data-rich element is useful |
| Event management | `EventForm`, `EventStatus`, `BannerUploader`, `PublishAction`, `CloseEventDialog` | UI Arc |
| Attendees | `AttendeeList`, `AttendeeStatus`, `ExportAction` | UI Arc; Panel UI Web selectively for data-rich presentation |
| Check-in | `QRScanner`, `ManualTicketEntry`, `CheckInResult` | UI Arc controls; browser camera API behind a focused component |

## Shared components

- `PageHeader`
- `InlineNotice`
- `LoadingState`
- `EmptyState`
- `ErrorState`
- `PermissionState`
- `ConfirmDialog`
- `FormField`
- `StatusBadge`
- `CopyTicketCodeAction`

## Component rules

- UI Arc is the default for common controls and interactions.
- Panel UI Web is reserved for a specialist component that adds real value. It must not become a parallel default library.
- Tabler Icons are used consistently.
- Do not invent library component names or props. Verify the actual component page and source before installation.
- Every data-driven component supports loading, empty, error and success states.
- Do not show fake metrics or decorative charts.
