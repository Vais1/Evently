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
