---
name: evently-project
description: Architecture, invariants and delivery guidance for Evently, the CSC3074 Event Registration and Check-in Platform (React + TanStack Start, Hono, DynamoDB, S3, Better Auth, EC2/ALB/ASG, Terraform). Use whenever you plan, implement, test, review, document or deploy anything in this repository, including DynamoDB transactions, ticket/QR check-in, organizer auth, S3 banners/exports, UI Arc/Panel UI screens, Terraform/AWS infrastructure, cost, or the course report and demo, even if the user does not say "Evently".
---

# Evently project skill

`AGENTS.md` holds the project rules and is already in context. This skill adds the working method and a routing table so you load only the documents the task needs (all under `docs/`; `docs/README.md` is the full index).

## Route by task

| Task | Read |
|---|---|
| Registration, capacity, duplicates, tickets | `docs/architecture/data-model.md`, `api-contracts.md` |
| Check-in, QR, manual entry | `docs/architecture/data-model.md`, `docs/ui/screens.md` |
| Organizer login, allowlist, ownership | `docs/architecture/authentication.md`, `security.md` |
| Banners, CSV export, backups | `docs/architecture/object-storage.md` |
| Routes, error shape, health checks | `docs/architecture/api-contracts.md` |
| Screens, components, tokens | `docs/ui/design-system.md`, `screens.md`, `component-map.md` |
| VPC, ALB, ASG, IAM, security groups | `docs/architecture/aws.md`, `security.md`, `docs/infrastructure/terraform.md` |
| Cost, budget, teardown | `docs/infrastructure/cost-and-operations.md` |
| What to build next, acceptance criteria | `docs/delivery/implementation-plan.md` |
| Tests and Week 16 evidence | `docs/delivery/testing-and-evidence.md` |
| Rubric, report, demo, AI disclosure | `docs/product/` |
| Package or AWS API syntax | `docs/references.md`, then the official docs and installed versions |

## Why the invariants exist

- **Registration is one `TransactWriteItems`** (capacity increment + ticket + email claim) because a read-then-write races under concurrency and breaks the "exactly one winner for the last seat" test.
- **Check-in is one transaction** (ticket `REGISTERED`→`CHECKED_IN` + `checkedInCount`) so a repeat scan or two instances cannot double-count.
- **Never decide capacity, duplicates or ticket state from a GSI read**; GSIs are eventually consistent.
- **Store only the SHA-256 of the Base32 ticket token**; the raw token is shown once and never logged.
- **Authorization lives in Hono** (session, allowlist, ownership), never only in the React UI.
- **S3 stays private**, server-generated keys, short-lived signed URLs.
- **EC2 is replaceable**: no state on instance disks; the instance profile, not keys, grants AWS access.

## Method

1. Inspect the repository and git state first; preserve working code.
2. Load the routed documents; verify package and AWS APIs against current official docs and installed versions (do not invent props, options or component names).
3. Implement in `docs/delivery/implementation-plan.md` order; continue through safe local milestones without waiting for approval at each step.
4. Run the checks the repo supports and record real results in `docs/delivery/testing-and-evidence.md`.
5. If documents conflict, do not choose silently: add the conflict to `docs/delivery/open-decisions.md`.
6. Stop before irreversible or billable AWS actions (`terraform apply`/`destroy`, deleting data): show the plan, account, Region and cost, then wait for approval.

Never fabricate test, deployment, scaling, failover or billing evidence. Do not use sub-agents unless the user asks.
