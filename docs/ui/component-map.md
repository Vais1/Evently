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
| Organizer shell | `Header` (shell.tsx): brand, destinations and the account menu with the organizer's email and Sign out, shown on every page | Panel UI `NavigationMenu`, `Menu`, `Avatar`, `AlertDialog` |
| Dashboard | event rows with status, reservation meter and one next action | Panel UI `Chip`, `Badge`; shared picture transition |
| Event management | one workspace: header, `Stat` figures with `RollingNumber`, then `Tabs` for Details, Attendees and Check-in. Details stay mounted so edits survive tab switches | Panel UI `Tabs`, `Stat`, `DatePicker`, `TimePicker`, `AlertDialog`, `Frame` |
| Attendees | guest rows, search, filters, per-guest `AlertDialog` confirmation, CSV export | Panel UI `Frame`, `Input`, `Chip`, `Badge`, `Avatar`, `AlertDialog` |
| Check-in | camera stage, a large verdict (words, icon and colour, with a vibration), manual code entry, recent check-ins | Panel UI controls; browser camera API behind a focused component |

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
- UI Arc supplies motion rules and five vendored components (below). Use one component per job: where an Arc component is listed, do not also build or import a Panel UI one.

### Arc components in `apps/web/src/arc`

| Job | Component | Used in |
|---|---|---|
| Banner upload with type and size checks, progress, retry | `FileDropzone` | Event editor, banner |
| Capacity with limits and a hint at the limit | `NumberField` | Event editor |
| Filtering one list into a few views, with counts | `SegmentedControl` | Dashboard, guest list |
| Irreversible action confirmed in place | `ConfirmMorph` | Close registration |
| Copy a link | `CopyButton` | Organizer event header |
- Tabler Icons are used consistently.
- Do not invent library component names or props. Verify the actual component page and source before installation.
- Every data-driven component supports loading, empty, error and success states.
- Do not show fake metrics or decorative charts.
