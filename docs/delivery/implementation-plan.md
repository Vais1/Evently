# Evently implementation plan

This plan is the delivery order for the application and AWS proof. The agent should continue through all safe local milestones rather than stopping after producing a plan.

## Milestone 0 — Repository reconnaissance and decision lock

**Work**
- Inspect the actual repository, git status, existing architecture and current dependencies.
- Identify existing code that can be retained.
- Compare the repository against the documents in `docs/` and record gaps.
- Confirm only deployment inputs that genuinely block cloud deployment.

**Acceptance**
- Current repo state and risks documented.
- No existing work overwritten.
- Package manager and workspace state understood.
- Open decisions are listed with owners.

## Milestone 1 — Monorepo foundation

**Work**
- Establish pnpm workspace if not already present.
- `apps/web`: TanStack Start + React + Vite.
- `apps/api`: Hono on Node.js.
- `packages/shared`: shared types and request/response contracts.
- `packages/ui`: shared UI composition where useful.
- Add independent web/API health endpoints.
- Add consistent scripts for dev, build, typecheck, lint and tests.

**Acceptance**
- Both processes run locally.
- `GET /healthz` and `GET /api/health` pass.
- Production builds complete.
- No server-only module leaks into browser bundles.

## Milestone 2 — DynamoDB model and repository layer

**Work**
- Define `EventlyData` keys and GSI1/GSI2.
- Implement event, ticket/registration and email-claim item helpers.
- Add DynamoDB Local for local tests if useful.
- Implement repository methods using AWS SDK v3.
- Implement atomic registration and check-in transactions.

**Acceptance**
- Create/read/update event tests pass.
- Duplicate email test passes.
- Concurrent last-seat registration allows exactly one success.
- Failed transaction leaves no partial writes.
- Ticket token hash is stored; raw token is not.
- Concurrent duplicate check-in increments `checkedInCount` once.

## Milestone 3 — Public attendee experience

**Work**
- Published event list.
- Event detail page.
- Guest registration form.
- Ticket confirmation page with QR and human-readable code.
- Capacity, closed-event and duplicate-email states.

**Acceptance**
- Only published events appear.
- Full/closed events cannot be registered.
- Successful registration returns a unique ticket.
- Registration errors are clear and accessible.
- Mobile layout is usable.

## Milestone 4 — Organizer authentication and event management

**Work**
- Configure Better Auth stateless Google OAuth.
- Mount auth routes in Hono.
- Implement server-side email allowlist.
- Build organizer dashboard and event CRUD.
- Implement event publish/close and ownership checks.

**Acceptance**
- Allowlisted organizer can sign in.
- Non-allowlisted account is rejected.
- Organizer A cannot read or mutate Organizer B's event.
- No auth database is introduced without an approved architecture change.
- Session behaviour and revocation limitations are tested and documented.

## Milestone 5 — Check-in, banners and reporting

**Work**
- Browser QR scanner over HTTPS.
- Manual ticket-code entry.
- Atomic ticket status + event counter transaction.
- Event banner upload to S3.
- CSV export to S3 and short-lived signed download.
- Spreadsheet formula escaping.

**Acceptance**
- Valid ticket checks in once.
- Repeat scan does not increment attendance.
- Wrong-event and invalid tokens are rejected.
- Manual code entry works.
- Banner is validated and stored in the correct prefix.
- CSV export is private and downloadable only by the authorized organizer.

## Milestone 6 — UI and quality hardening

**Work**
- Build the UI from Panel UI Web components.
- Follow UI Arc's motion rules for any animation, and use the vendored Arc components listed in `docs/ui/design-system.md` for their jobs.
- Use Tabler Icons.
- Unify tokens and styling.
- Complete responsive, keyboard and accessibility states.
- Add error boundaries and clear API error handling.

**Acceptance**
- No duplicate UI primitives.
- Loading, empty, error, success and permission states exist.
- Keyboard focus and accessible labels work.
- Camera fallback is clear.
- Production build, lint, typecheck and tests pass.

## Milestone 7 — Terraform and AWS infrastructure

**Work**
- Create VPC, two public subnets in separate AZs, Internet Gateway and route tables.
- Add S3 and DynamoDB gateway endpoints.
- Add ALB, target groups, listeners and health checks.
- Add launch template and ASG.
- Add DynamoDB table, S3 bucket, IAM role, Security Groups, CloudWatch logs and alarms.
- Split persistent data state from temporary compute/network state as documented.
- Produce and review a Terraform plan.

**Acceptance**
- `terraform fmt`, `terraform validate` and plan review pass.
- Plan matches `docs/architecture/aws.md`.
- Estimated cost is checked against the US$20 ceiling.
- No real AWS mutation occurs without explicit approval.

## Milestone 8 — Deployment, connectivity and resilience evidence

**Work**
- Deploy the same versioned release to both instances.
- Configure domain and ACM certificate.
- Verify both target groups healthy.
- Verify EC2 role access to DynamoDB and S3.
- Test registration, check-in, banners and exports in AWS.
- Demonstrate scale-out, scale-in and instance replacement.
- Run logical backup and restore test.
- Record actual cost and evidence.

**Acceptance**
- Two healthy instances run in separate AZs.
- ALB routes web and API requests correctly.
- EC2 reads/writes DynamoDB and S3 using its instance role.
- CPU test shows scale-out to three and later scale-in to two.
- Terminating one instance results in replacement while service remains available.
- Backup restore is verified.
- Actual spend remains below US$20.
- Week 16 report, demo and individual evidence can be assembled from real results.

## Delivery rules

- Work in this order unless repository inspection reveals a dependency that requires a documented adjustment.
- Preserve working code.
- Do not create fake AWS evidence.
- Do not run `terraform apply` or `terraform destroy` without explicit approval.
- Do not add excluded features to fill time.
- Keep the implementation shippable at each coherent milestone.
