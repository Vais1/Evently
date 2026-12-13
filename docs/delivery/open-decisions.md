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

### Local preflight on 13 December 2026

Codex discovered the selected skills and read-only AWS MCP catalogue. An unsigned regional query succeeded. No active Lab session was available to verify the operator identity, effective permissions, credit or Region. LL-1 to LL-4 remain open. See the [Lab runbook](../infrastructure/learner-lab.md). No architecture change is approved by the tooling setup.

## Implementation-level choices to verify

- Better Auth version and QR camera scanning remain open. The verified local choices are in [testing evidence](testing-and-evidence.md).
- Better Auth stateless Google OAuth cookie settings for the installed version.
- Final banner dimension/format validation and presigned URL expiry.
- Final log retention and dashboard detail.

## Milestone 1–3 clarifications

- The agreed design uses `ownerId`. The data model previously said `organizerId`. The repository and model now follow the agreed design with one owner field. The organizer session will supply its value in Milestone 4.
- The public API exposes only published events. Closed and missing detail links therefore share an unavailable screen. Registration against a closed event still returns 409.
- The UI guide initially reserved Panel UI Web for organizer screens. The explicit request to use both systems in the attendee flow extends that selection to the read-only capacity meter. Arc owns common controls.
- Ticket confirmation replaces the full detail view in memory. A permanent ticket URL would conflict with one-time issuance. New organizer uploads remain Milestone 5 work.

## Decision process

For any proposed architecture change:
1. State the current decision.
2. Explain why a change is needed.
3. Describe cost, security and assignment impact.
4. Recommend the smallest valid change.
5. Wait for explicit approval before replacing a fixed decision.

Do not turn a deployment prerequisite into a reason to stop local implementation.
