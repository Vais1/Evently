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

## Implementation-level choices to verify

- Exact Node.js LTS version supported by current TanStack Start, Hono and dependencies.
- Exact stable versions of TanStack Start, Hono, Better Auth, AWS SDK v3 and UI libraries.
- Validation library, test runner and browser E2E tooling, based on repository state.
- QR rendering/scanning library and browser compatibility.
- Better Auth stateless Google OAuth cookie settings for the installed version.
- Final banner dimension/format validation and presigned URL expiry.
- Final log retention and dashboard detail.

## Decision process

For any proposed architecture change:
1. State the current decision.
2. Explain why a change is needed.
3. Describe cost, security and assignment impact.
4. Recommend the smallest valid change.
5. Wait for explicit approval before replacing a fixed decision.

Do not turn a deployment prerequisite into a reason to stop local implementation.
