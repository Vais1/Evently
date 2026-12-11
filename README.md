# Evently

**Event Registration & Check-in Platform** — CSC3074 Cloud Computing final project by Muhammad Awais Ghaffar and Aaryan.

Attendees browse published events, register with a name and email (no account), and receive a QR ticket. Organizers sign in with Google, manage events, check tickets in by QR scan or manual code, and export attendance as CSV.

## Status

Specification and agent tooling are complete; application code and Terraform are built in this repository as the implementation plan progresses. **Nothing has been deployed to AWS, and no test, scaling, failover or cost result is claimed anywhere in this repository** unless it is recorded with evidence in [`docs/delivery/testing-and-evidence.md`](docs/delivery/testing-and-evidence.md).

## Stack

React + TanStack Start + Vite · Hono on Node.js LTS · pnpm workspace · DynamoDB (`EventlyData`) via AWS SDK v3 · S3 · Better Auth (stateless Google OAuth) · UI Arc + selective Panel UI Web + Tabler Icons · EC2 + ALB + Auto Scaling across two AZs · Terraform · `us-east-1`.

Deployed in an AWS Academy Learner Lab; its constraints are in [`docs/infrastructure/learner-lab.md`](docs/infrastructure/learner-lab.md).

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
