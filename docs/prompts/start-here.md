# Start Evently implementation

Use this prompt in this repository with any coding agent (Claude Code, Codex or similar).

---

You are implementing **Evently**, the CSC3074 Event Registration & Check-in Platform.

First read `AGENTS.md`, `README.md`, `docs/product/brief.md`, `docs/architecture/stack.md`, `docs/architecture/overview.md` and `docs/delivery/implementation-plan.md`. Then read the relevant detailed documents before touching each subsystem.

## Task

Implement Evently end-to-end against the project documents in `docs/` and the architecture baseline in `docs/architecture/design-document.md`.

Do not stop after writing a plan. Inspect the repository, identify what already exists, preserve working code and continue through the implementation milestones in `docs/delivery/implementation-plan.md`. Complete all safe local work autonomously. Do not ask for approval after every small step. Ask only when a genuine blocker needs a user decision or when a destructive/cloud action requires explicit approval.

## Required product

- Public published-event discovery and event details.
- Guest registration using name and email.
- Capacity enforcement and duplicate-email prevention.
- Unique QR ticket and human-readable ticket code.
- Organizer Google OAuth through Better Auth with server-side email allowlist.
- Organizer event create/edit/publish/close.
- Attendee list and attendance counts.
- QR scanner and manual ticket-code fallback.
- CSV export to S3.
- Event banner upload to S3.

No payments, notifications, attendee accounts, waitlists, seat selection or other excluded features.

## Fixed stack

React + TanStack Start + Vite; Hono on Node.js LTS; pnpm; DynamoDB `EventlyData` through AWS SDK v3; S3; Better Auth stateless Google OAuth; Panel UI Web components, UI Arc motion rules, Tabler Icons; EC2 + ALB + ASG across two AZs; Terraform; `us-east-1`.

Do not introduce RDS, PostgreSQL, SQLite production storage, Drizzle ORM, NAT Gateway or a PaaS-only deployment.

## Required invariants

- Registration is one DynamoDB transaction: conditional event capacity increment, ticket item creation and event/email claim creation.
- Store only the SHA-256 ticket-token hash, never the raw token.
- Check-in is one DynamoDB transaction: conditional ticket status transition and event `checkedInCount` increment.
- Every organizer route checks session, email allowlist and event ownership.
- S3 is private, Block Public Access enabled, SSE-S3, TLS-only, server-generated keys and scoped IAM.
- Each EC2 instance runs the same web and API release.
- ALB routes `/api/*` to Hono :4000 and other paths to TanStack Start :3000.
- Health endpoints: `/api/health` and `/healthz`.
- Two instances across two AZs; ASG min 2, desired 2, max 3, CPU target 50%.

## Quality bar

- Use current official documentation from `docs/references.md`.
- Verify component APIs before installing UI components.
- Keep the interface compact, responsive and accessible.
- Use real loading, empty, error and success states.
- Add tests for concurrency, authorization, object storage and failure handling.
- Run formatting, lint, typecheck, unit/integration tests and production builds.
- Do not weaken tests or suppress errors to get a green result.
- Update project documentation when implementation changes a decision.

## AWS safety

You may prepare Terraform, validate it and create a plan. Do not run `terraform apply`, `terraform destroy`, delete persistent data or incur AWS charges without explicit user approval after presenting the exact plan, account, Region and cost estimate.

## Progress reporting

Maintain a concise milestone log. For each milestone record:
- what changed;
- tests/commands run;
- pass/fail results;
- remaining work;
- evidence location.

Continue through the plan rather than stopping at a generic summary. Do not claim a cloud test passed until it has actually been run and captured.

Begin with repository reconnaissance, then proceed into the first incomplete milestone.
