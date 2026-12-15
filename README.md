# Evently

**Event Registration & Check-in Platform** — CSC3074 Cloud Computing final project by Muhammad Awais Ghaffar and Aaryan.

Attendees browse published events, register with a name and email (no account), and receive a QR ticket. Organizers sign in with Google, manage events, check tickets in by QR scan or manual code, and export attendance as CSV.

## Status

The attendee and organizer applications, native local tests, release packager and Terraform stacks are implemented. [Local evidence](docs/delivery/testing-and-evidence.md) is separate from live Google, AWS and coursework verification.

## Local development

On Windows use Node 24 LTS, pnpm 10.18.0 and PowerShell 7. In the first terminal run the following from the checkout.

```powershell
pnpm install --frozen-lockfile
pnpm db
```

Keep that process open. The first run downloads Amazon Corretto 21 and DynamoDB Local v3 from official distribution endpoints and verifies SHA-256 checksums. The tools and persistent development data live under %LOCALAPPDATA%\Evently\native. Stop Java with Ctrl+C. The local service has no authentication and listens on port 8000 across interfaces. Block inbound traffic at the host firewall, decline public network sharing and use only synthetic records.

In a second terminal run the following commands.

```powershell
pnpm local
pnpm dev
```

The first command initializes EventlyData and seeds missing demo events. Open [Evently](http://localhost:3000). Search by event or venue and use Open spots only to hide full events. Save the QR and code as a PNG, print the ticket or save a PDF before leaving. For a lost ticket the owner verifies the attendee and checks them in from the attendee list. No token recovery by email is offered.

For [organizer sign-in](http://localhost:3000/organizer) configure a Google web client following [authentication](docs/architecture/authentication.md). Supply the settings from .env.example in the API process environment or use the ignored apps/api/.env for local application settings. Never put AWS credentials there. Demo events belong to a separate seed owner. Create your own drafts to manage them. Filter the dashboard by status, open details to publish or use the Check-in shortcut. In Attendees, the Waiting filter shows guests yet to arrive. CSV export always includes the whole event. Local mode has no S3 account access. The browser suite exercises uploads and downloads using a disposable HTTP test service.

The web server uses port 3000 and Hono uses port 4000. The local proxy forwards /api requests. SSR uses the API directly. To change the local DB port set DYNAMODB_LOCAL_PORT in both terminals before running the commands. Keep EVENTLY_STORAGE unset locally. [Web health](http://localhost:3000/healthz) and [API health](http://127.0.0.1:4000/api/health) are independent.

See [workspace commands](AGENTS.md#commands) for the checks. Stop development servers before `pnpm build` and `pnpm start`. The latter runs the actual compiled applications, with a local API proxy unless NODE_ENV is production. The [release and infrastructure runbook](docs/infrastructure/terraform.md) covers Linux packaging, systemd and offline Terraform checks.

## Stack

React + TanStack Start + Vite · Hono on Node.js LTS · pnpm workspace · DynamoDB (`EventlyData`) via AWS SDK v3 · S3 · Better Auth (stateless Google OAuth) · Panel UI Web + UI Arc motion rules and selected components + Tabler Icons · EC2 + ALB + Auto Scaling across two AZs · Terraform · `us-east-1`.

Deployment targets an AWS Academy Learner Lab; its constraints are in [`docs/infrastructure/learner-lab.md`](docs/infrastructure/learner-lab.md).

Not used: RDS/PostgreSQL, SQLite in production, Drizzle or any ORM, NAT Gateway, PaaS-only hosting. Details: [`docs/architecture/stack.md`](docs/architecture/stack.md).

## For coding agents

| File | Role |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Canonical rules for every agent (Codex, Claude Code, Cursor, Copilot, …) |
| [`CLAUDE.md`](CLAUDE.md) | Imports `AGENTS.md`; adds Claude Code specifics only |
| `.claude/skills/evently-project/`, `.agents/skills/evently-project/` | Identical project skill for Claude Code and `.agents`-aware tools |
| `.claude/settings.json` | Enables the official AWS `aws-core` plugin (skills + docs MCP) for this repo |
| [`docs/README.md`](docs/README.md) | Task-to-document map |
| [`docs/prompts/`](docs/prompts) | Ready-to-use implementation and review prompts |

## Documentation

Everything lives under [`docs/`](docs/README.md): product and course requirements, architecture and contracts, infrastructure and cost, UI, delivery plan and evidence. Ten architecture diagrams (PNG + editable Mermaid) are in [`diagrams/`](diagrams) and indexed in [`docs/architecture/diagrams.md`](docs/architecture/diagrams.md).

## Safety boundary

The documents authorize local code, tests and planning only. Never run `terraform apply` or `terraform destroy`, delete persistent data, or change billing-sensitive AWS resources without explicit approval after the exact plan, account, Region and cost have been shown. Secrets, `.env` files and Terraform state never go in Git.

## Budget

Planning estimate **US$9.20** for the scheduled usage; assignment target US$0–10, hard ceiling US$20 ([`docs/infrastructure/cost-and-operations.md`](docs/infrastructure/cost-and-operations.md)). It is an estimate, not a bill.

## Verify the documentation

```bash
python scripts/verify-docs.py
```

Checks required files, relative links and image paths, stale references to removed files, and that the two skill copies match.
