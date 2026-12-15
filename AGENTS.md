# Evently — shared instructions for coding agents

This file is the canonical project instruction set for every coding agent (Codex, Claude Code, Cursor, Copilot and others). `CLAUDE.md` imports it and adds only Claude-specific notes. Keep project rules here, not in tool-specific files.

## 1. Product objective

Build Evently, a lightweight event registration and check-in platform for small events.

Attendees discover published events, register with name and email without creating accounts, receive a unique QR ticket and present it at entry. Organizers authenticate, create and publish events, manage attendees, check tickets in and export attendance CSVs.

## 2. Where things are

Read `docs/README.md` for the task-to-document map. Start with these four, then the document for the subsystem you touch:

| Need | Document |
|---|---|
| Product scope | `docs/product/brief.md` |
| Course requirements and rubric | `docs/product/assignment-requirements.md` |
| Fixed technology choices | `docs/architecture/stack.md` |
| System narrative and agreed baseline | `docs/architecture/overview.md`, `docs/architecture/design-document.md` |
| Data, API, auth, storage, security | `docs/architecture/{data-model,api-contracts,authentication,object-storage,security}.md` |
| AWS topology, Terraform, cost | `docs/architecture/aws.md`, `docs/infrastructure/{terraform,cost-and-operations}.md` |
| UI | `docs/ui/{design-system,screens,component-map}.md` |
| Delivery order, tests, evidence, open items | `docs/delivery/{implementation-plan,testing-and-evidence,open-decisions}.md` |
| Official package/AWS docs | `docs/references.md` |

**Precedence when documents conflict.** The lecturer's brief (condensed in `docs/product/assignment-requirements.md`) controls course requirements; `docs/architecture/design-document.md` controls the agreed architecture; the other documents translate those into implementation detail and must not silently change them; official vendor docs (`docs/references.md`) control current package and AWS behaviour. Do not silently pick a side: record the conflict and a proposed correction in `docs/delivery/open-decisions.md`.

Superseded and not to be used: an earlier 41-page Evently draft and the earlier CloudDocs kits (different app; PostgreSQL/Drizzle).

### Repository state

The workspace includes public and organizer flows, a native local database launcher, tests, release tooling and two Terraform stacks. Inspect the current tree and history before changes. Keep local development native.

The project skill `evently-project` is kept as two identical copies, `.claude/skills/evently-project/` (Claude Code) and `.agents/skills/evently-project/` (Codex and other `.agents`-aware tools). Edit both together.

`python scripts/verify-docs.py` checks documentation integrity (required files, relative links, stale references, skill copies in sync). Run it after any documentation change.

## Commands

Use Node 24 LTS, pnpm 10.18.0 and PowerShell 7 on Windows. Run from the repository root.

- `pnpm install --frozen-lockfile` installs the workspace.
- `pnpm db` runs native DynamoDB Local v3 using a checksum-verified Corretto 21 distribution. Leave it running. In another terminal `pnpm local` initializes the table and seeds missing demo events.
- `pnpm dev` runs both servers. Web uses port 3000 and API uses port 4000.
- `pnpm format` writes formatting. Verify with `pnpm format:check`, `pnpm lint` and `pnpm typecheck`.
- `pnpm test` runs Node unit and DynamoDB Local integration tests.
- `pnpm build` builds both applications. Install Chromium once with `pnpm exec playwright install chromium`, then run `pnpm e2e` after building. Tests use ports 3100 and 4100 and disposable local tables.
- `pnpm start` runs the compiled servers. `pnpm release` builds and packs the Linux x64 archive with Python 3.12+. Follow docs/infrastructure/terraform.md for offline validation.
- `python scripts/verify-docs.py` checks documentation integrity.

## 3. Fixed stack

- React, TanStack Start, Vite.
- Hono API, Node.js LTS.
- pnpm workspaces.
- Amazon DynamoDB, one table named `EventlyData`, on-demand capacity.
- AWS SDK for JavaScript v3; no SQL ORM.
- Amazon S3.
- Better Auth, stateless Google OAuth for organizers.
- Panel UI Web components (`panelui-web`), UI Arc motion rules and a small set of vendored Arc components, Tabler Icons.
- EC2, Application Load Balancer, EC2 Auto Scaling Group, two AZs.
- Terraform, IAM instance profile, Security Groups, CloudWatch.

Do not substitute RDS, PostgreSQL, SQLite as production storage, Drizzle ORM, a PaaS-only host, a NAT Gateway, or unrelated managed services.

## 4. Product scope

### Included

- Public published-event list and event details.
- Organizer sign-in through Google OAuth and a configured email allowlist.
- Organizer event creation, editing, publishing and closing.
- Guest attendee registration with name and email.
- Capacity enforcement and duplicate-email prevention.
- Unique ticket code and QR payload.
- QR camera check-in and manual ticket-code fallback.
- Attendance totals, attendee list and CSV export.
- Event banner upload to S3.

### Excluded from release one

Payments, refunds, paid ticket tiers, seat selection, notifications, attendee accounts, waitlists, recurring events, calendar integration, native mobile apps, CDN, WAF, NAT Gateway, RDS, Lambda and managed cache.

## 5. Application boundaries

- TanStack Start owns browser routes, page rendering, SSR and page loaders.
- Hono owns API routing, request validation, authorization, business rules, DynamoDB and S3 operations.
- Browser code never receives AWS credentials, raw S3 object keys for private files, server secrets or direct database access.
- Keep the web process and API process separate on each EC2 instance.
- TanStack Start listens on port 3000 and exposes `GET /healthz`.
- Hono listens on port 4000 and exposes `GET /api/health`.
- ALB sends `/api/*` to the Hono target group and all other paths to the web target group.

## 6. Data integrity rules

- Use one DynamoDB table with `pk` and `sk`.
- Use `GSI1` for published events and event registrations; use `GSI2` for organizer event lists.
- Do not rely on GSI reads for immediate capacity, duplicate or ticket-state decisions. GSI reads are eventually consistent.
- Registration must use one `TransactWriteItems` operation to conditionally increment event capacity, create the ticket record and create the event/email claim. All three writes succeed or none do.
- Generate a high-entropy 128-bit ticket token, encoded as a human-readable Base32 string (the same string is the QR payload and the manual-entry code). Store only its SHA-256 hash. Return the raw token only when issuing the ticket; never log it.
- Check-in must atomically update the ticket from `REGISTERED` to `CHECKED_IN` and increment the event's `checkedInCount`. Require the organizer to own the event. A repeated scan must not increment the counter again.
- Normalize email consistently before hashing the per-event uniqueness claim.

## 7. Object storage rules

- Use one private S3 bucket with prefixes `banners/`, `exports/`, `backups/` and `releases/`.
- Enable all S3 Block Public Access settings.
- Use SSE-S3 default encryption and deny non-TLS requests.
- Generate object keys on the server. Never trust a client-supplied bucket key.
- Validate banner format and size before upload. Current design limit: JPEG/PNG, maximum 5 MiB.
- Public published-event banners may be delivered with short-lived signed URLs. Organizer exports remain private and use short-lived presigned downloads.
- CSV generation must escape spreadsheet formula prefixes.
- Temporary exports and logical backups have a 30-day lifecycle. Keep banners while their event remains active.
- A failed metadata update after upload must clean up the orphaned new object where safe.

## 8. UI rules

- Panel UI Web is the component and design system (owner decision, 14 December 2026). Do not use `panelui-native`.
- Motion follows UI Arc's motion rules and tokens. Arc components are used only for the jobs listed in `docs/ui/design-system.md` (file dropzone, number field, segmented control, confirm morph, copy button), vendored in `apps/web/src/arc` with Tabler icons. Everything else is Panel UI Web. Never use two components for one job.
- Tabler is the icon set.
- Use one semantic token sheet (`apps/web/src/style.css`): shadcn roles for Panel UI Web on Tailwind CSS 4, plus Arc's motion values.
- Use actual documented props and APIs. Do not invent component names or variants.
- Design loading, empty, error, success, permission-denied and pending states.
- Provide visible focus, keyboard operation, accessible labels, reduced-motion support and responsive layouts.
- Keep attendee registration extremely clear and organizer check-in fast. Manual entry is mandatory fallback when camera access is unavailable.
- Avoid filler copy, fake metrics and decorative panels.

## 9. Security rules

- Organizer email allowlist is enforced server-side on every protected Hono route.
- Validate all request bodies, route parameters, uploaded files and query values.
- Enforce event ownership for every organizer operation.
- Use HTTPS for public access and TLS to AWS services.
- Use an EC2 instance profile with least-privilege IAM. Never embed AWS access keys.
- EC2 inbound ports 3000 and 4000 accept traffic only from ALB-SG. Do not open SSH.
- Use SSM Session Manager for administration.
- Do not log credentials, raw ticket tokens, cookies, OAuth tokens or presigned URLs.
- Use synthetic attendee data during tests and delete it according to the agreed retention plan.

## 10. Infrastructure rules

- Region baseline `us-east-1`.
- VPC baseline `10.20.0.0/16`.
- Two public subnets in separate AZs: `10.20.1.0/24` and `10.20.2.0/24`.
- EC2 baseline: Amazon Linux 2023, `t3a.small`, 8 GiB encrypted gp3 root volume.
- ASG: min 2, desired 2, max 3; average CPU target 50%; initial warm-up/grace 180 seconds.
- ALB: HTTP 80 redirects to HTTPS 443 after a domain and ACM certificate are configured.
- Target groups: web port 3000 `/healthz`; API port 4000 `/api/health`.
- S3 and DynamoDB gateway endpoints avoid NAT Gateway charges.
- CloudWatch log retention baseline 7 days; high CPU alarm above 70% for 5 minutes; unhealthy target alarm for at least one unhealthy target over two consecutive periods.
- One-minute EC2 detailed monitoring is used during scaling tests where required by the design.

The public-subnet EC2 layout is a cost-conscious coursework design. Its public addresses support outbound HTTPS to AWS services, Google OAuth, Systems Manager and required administration endpoints. The EC2 security group still rejects direct inbound application traffic from the internet.

## 11. Cost and academic requirements

- Latest planning estimate: US$9.20 for the stated scheduled usage.
- Assignment target: US$0–10; hard ceiling: US$20.
- No Free Tier credits are assumed. Recalculate in AWS Pricing Calculator before provisioning.
- Record actual AWS costs and active hours.
- The course requires an AI-use disclosure. Do not fabricate individual contributions, test evidence or deployment results.

## 12. Agent workflow

1. Inspect repository structure, current git state and existing implementation.
2. Read the relevant project documents and official docs.
3. Map existing work to `docs/delivery/implementation-plan.md`; preserve working code.
4. Implement in dependency order. Continue through all safe milestones without waiting for approval after each one.
5. Run formatting, lint, type checks, unit/integration/E2E tests and production builds that the repository supports.
6. Update evidence and open decisions as facts change.
7. Stop before irreversible AWS actions. Show the exact plan, account, Region and cost, then wait for explicit approval.
8. Report actual results, not intended results.

Do not weaken tests, hide errors, add unrelated features or delegate to sub-agents unless the user requests it.

## 13. AWS Academy Learner Lab

Deployment targets a Learner Lab: temporary session-token credentials, no IAM role creation (use the provided `LabInstanceProfile`), a fixed credit and possible service restrictions. Read `docs/infrastructure/learner-lab.md` before writing Terraform or IAM. The conflicts with the fixed design are tracked as LL-1 to LL-4 in `docs/delivery/open-decisions.md`; do not change the IAM design until approved. Never write lab credentials to files in the repository.

## 14. Agent tooling for AWS

Use the paired `evently-learner-lab` and `evently-aws-infrastructure` skills with `evently-project`. Keep every project skill identical under both agent directories. Follow [the lab runbook](docs/infrastructure/learner-lab.md) and [official references](docs/references.md). The selected Agent Toolkit catalogue skills are pinned in `scripts/aws/skills.json`. The project disables the bundled AWS Core plugin to avoid duplicate servers and skills. Use the Terraform AWS provider docs for HCL. Never adopt a generic skill's NAT, private subnet, container, IAM creation, provisioning or teardown recipes for Evently.

Each agent uses one `aws-mcp` entry and the same PowerShell launcher. Keep `--read-only` and us-east-1 for signing and workloads. With no saved Lab session only isolated documentation mode uses `--skip-auth`. After local Connect, use SigV4 with temporary session credentials. Do not infer authenticated access from a tool list or region catalogue. Never ask for credentials in chat, log them, dump the environment or weaken read-only mode. Run only the authorized inspection operations. No paid APIs. Treat unavailable tools, denied reads and untested writes as separate results. Verify credits in AWS Academy. Keep LL-1 through LL-4 open until supported by evidence and approval.

## 15. Terraform mutation gate

Never run `terraform apply` or `terraform destroy`, delete persistent data, or change billing-sensitive AWS resources without explicit user approval after showing the exact plan, account, Region and cost estimate.
