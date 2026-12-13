# Evently component map

This maps product responsibilities to component roles. It is not a command to install every component in either library.

## Public attendee experience

| Screen | Application components | UI foundation |
|---|---|---|
| Event list | `EventList`, `EventCard`, `EventStatus`, `EventAvailability` | Panel UI `Frame`, `Input`, `Checkbox`, `Badge`; Tabler icons |
| Event details | `EventDetails`, `EventBanner`, `EventMetadata`, `RegistrationCallToAction` | Panel UI `Frame`, `Badge`, `RangeMeter` |
| Registration | `RegistrationForm`, `FieldError`, `CapacityNotice`, `SubmitState` | Panel UI `Field`, `Input`, `Button`, `Alert` |
| Ticket | `TicketView`, `TicketCode`, `QRCodeDisplay`, `PrintTicketAction, SaveTicketImage` | Panel UI `Frame` and `Button`; QR renderer selected after repo inspection |

## Organizer workspace

| Screen | Application components | UI foundation |
|---|---|---|
| Organizer shell | `OrganizerShell`, `OrganizerNavigation`, `AccountMenu` | Panel UI |
| Dashboard | `EventOverview`, `AttendanceSummary`, `EventList` | Panel UI `Frame`, `Chip`, `Badge` |
| Event management | `EventForm`, `EventStatus`, `BannerUploader`, `PublishAction`, `CloseEventDialog` | Panel UI |
| Attendees | `AttendeeList`, `AttendeeStatus`, `ExportAction` | Panel UI `Frame`, `Field`, `Chip`, `Badge` |
| Check-in | `QRScanner`, `ManualTicketEntry`, `CheckInResult` | Panel UI controls; browser camera API behind a focused component |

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

- Panel UI Web is the component library for every screen.
- UI Arc supplies motion rules only; do not add its components alongside Panel UI.
- Tabler Icons are used consistently.
- Do not invent library component names or props. Verify the actual component page and source before installation.
- Every data-driven component supports loading, empty, error and success states.
- Do not show fake metrics or decorative charts.
