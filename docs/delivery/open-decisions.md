# Open decisions and deployment prerequisites

The architecture baseline is fixed unless the user explicitly approves a change. The items below are deployment inputs or implementation details that still require confirmation.

## Required before public deployment

| Item | Why it is needed | Owner / action |
|---|---|---|
| AWS account and billing access | Confirm account, budget, quotas and credentials | Team |
| Exact AZ selection | Select two distinct available AZs in `us-east-1` | Infrastructure lead |
| Domain and ACM certificate | HTTPS listener and Google OAuth callback | Team |
| Google OAuth client ID/secret | Organizer sign-in | Auth owner |
| Organizer email allowlist | Restrict organizer access | Team |
| Better Auth secret | Sign and encrypt session data | Auth owner |
| AWS Pricing Calculator refresh | Verify the US$9.20 estimate with actual inputs | Both |
| Terraform state strategy | Local single-operator state or remote backend/locking | Infrastructure lead |

## Learner Lab conflicts (proposed changes, not yet approved)

The team uses an AWS Academy Learner Lab; see [../infrastructure/learner-lab.md](../infrastructure/learner-lab.md). These conflict with fixed decisions, so none is applied until approved.

| # | Current decision | Conflict | Smallest proposed change |
|---|---|---|---|
| LL-1 | Terraform creates a least-privilege EC2 role and instance profile | Lab denies IAM creation; only `LabRole`/`LabInstanceProfile` exist | Reference the existing instance profile through a Terraform data source; document that scoped policies cannot be demonstrated, and show the lab role's actual permissions in the report |
| LL-2 | Budget ceiling US$20 | Lab credit may be lower | Treat the lower of the lab credit and US$20 as the stop-work ceiling |
| LL-3 | HTTPS with ACM on a team domain before OAuth | ACM and domain availability in the lab are unverified | Verify in the lab. If unavailable, record the limitation and a fallback (decision needed from the team) |
| LL-4 | Remote or single-operator Terraform state | Credentials rotate each session | Keep local state with one operator, outside Git |

### Resolved on 14 December 2026

| # | Decision | Basis |
|---|---|---|
| LL-1 | Use the existing LabInstanceProfile (LabRole). Scoped application policies cannot be demonstrated. | User instruction to adapt to Lab restrictions, then approval of the exact compute plan |
| LL-2 | Stop-work ceiling stays US$20 (remaining Lab credit was higher) | AWS Academy display |
| LL-3 | `evently.awaisg.dev` with a free ACM certificate, DNS-only records in the owner's Cloudflare zone | User choice; certificate issued |
| LL-4 | Local state, single operator, in `%LOCALAPPDATA%\Evently\tfstate` | Outside Git and OneDrive |

The persistent bucket is created outside Terraform because of a Lab deny. See [terraform.md](../infrastructure/terraform.md#release-procedure). Organizer allowlist and Google test user: the owner's chosen Gmail account. Google Cloud project `evently-517617`, consent screen External in Testing mode.

### Local preflight on 13 December 2026

Codex discovered the selected skills and read-only AWS MCP catalogue. An unsigned regional query succeeded. No active Lab session was available to verify the operator identity, effective permissions, credit or Region. LL-1 to LL-4 remain open. See the [Lab runbook](../infrastructure/learner-lab.md). No architecture change is approved by the tooling setup.

## Milestones 3–7 decisions and outstanding verification

Better Auth 1.7.30 uses one-hour encrypted sessions and a server allowlist. Verify the real Google redirect behind the ALB. The qr-scanner browser decoder has a manual fallback. Test physical cameras over HTTPS. Banners must decode as JPEG/PNG within 5 MiB and 16 megapixels. Signed links last five minutes. Terraform defines two seven-day log groups, a dashboard and two alarms. Confirm runtime IAM permissions and log delivery in the Lab.

The ephemeral stack models LL-1 as a gated profile lookup. This proposal creates no IAM identities. It requires separate approval and verified LabRole permissions before any real deployment. A passing mock plan grants no approval.

## Milestone 1–3 clarifications

- The agreed design uses `ownerId`. The data model previously said `organizerId`. The repository and model now follow the agreed design with one owner field. The verified organizer email now determines its value.
- The public API exposes only published events. Closed and missing detail links therefore share an unavailable screen. Registration against a closed event still returns 409.
- The UI guide initially reserved Panel UI Web for organizer screens. The explicit request to use both systems in the attendee flow extends that selection to the read-only capacity meter. Arc owns common controls.
- Ticket confirmation replaces the full detail view in memory. A permanent ticket URL would conflict with one-time issuance. Lost-ticket check-in uses the organizer-only registration reference.

## Decision process

For any proposed architecture change:
1. State the current decision.
2. Explain why a change is needed.
3. Describe cost, security and assignment impact.
4. Recommend the smallest valid change.
5. Wait for explicit approval before replacing a fixed decision.

Do not turn a deployment prerequisite into a reason to stop local implementation.

## UI library change · 14 December 2026

The project owner asked for Panel UI Web components and design, with motion following UI Arc. This supersedes "UI Arc primary, Panel UI Web selective" in the earlier baseline, including the line above that says Arc owns common controls. The copied Arc button and input (`packages/ui`) were removed. `AGENTS.md`, the design system and the component map are updated to match; the lecturer's brief does not name a UI library.

## Ended events and release updates · 14 December 2026

- No document said what happens after an event finishes. An event is now hidden from the public list and closed to registration once its end time passes. Registration stays open while it is running, for people at the door. Organizers can still check in and export.
- The design expected an Auto Scaling instance refresh for releases. The Learner Lab denies it, so the setting was removed from Terraform and instances are replaced one at a time by script.

## UI library: Arc components added · 16 December 2026

The project owner asked for both Panel UI Web and Arc components, following Arc's design system. This extends the 14 December decision (Panel UI Web for components, Arc for motion only). It is a narrow extension, not a return to "Arc primary":

- Five Arc components are vendored in `apps/web/src/arc`: `FileDropzone`, `NumberField`, `SegmentedControl`, `ConfirmMorph`, `CopyButton`. Each takes the place of a hand-built control (banner drop area, capacity stepper, filter chips, close-registration dialog, copy button). Panel UI Web has no file input, number field or copy button.
- Arc's `theme-switch` was not used: it depends on Arc's `Button`, which would duplicate Panel UI's.
- One new dependency, `motion`, which Arc's components need. Arc's `lucide-react` icons are replaced by Tabler through `arc/icons.ts`, so the icon rule still holds (Loader and Refresh have no filled Tabler glyph).
- Arc's `foundation.css` is not imported: it redefines `--accent`, `--background`, `--border` and `--foreground`, which Panel UI reads. The tokens the components need are mapped onto the shadcn roles instead.
- Cost, security and assignment impact: none. The lecturer's brief names no UI library, and no AWS resource changes.
- Milestone 6 still requires "no duplicate UI primitives": one component per job.
