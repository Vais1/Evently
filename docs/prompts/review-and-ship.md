# Evently final implementation review

Use after the implementation milestones are complete.

Review the actual repository and implementation against:

1. `docs/product/assignment-requirements.md`
2. `docs/architecture/overview.md` and `docs/architecture/aws.md`
3. `docs/architecture/data-model.md`, `docs/architecture/api-contracts.md`, `docs/architecture/authentication.md`, `docs/architecture/object-storage.md`
4. `docs/architecture/security.md`, `docs/ui/design-system.md`, `docs/delivery/testing-and-evidence.md`
5. `docs/delivery/implementation-plan.md`

## Required review

- Trace every user flow from browser to Hono to DynamoDB/S3.
- Verify capacity and duplicate-registration transaction conditions.
- Verify ticket hash storage and one-time atomic check-in.
- Verify organizer allowlist and event ownership checks on every protected route.
- Verify S3 privacy, object key generation, TLS-only policy and signed URL lifetime.
- Verify ALB path rules, health endpoints, target groups and ASG attachment.
- Verify two AZs, IAM role scope, Security Groups, gateway endpoints and CloudWatch alarms.
- Verify tests cover success, failure, concurrency and authorization.
- Verify the UI uses Panel UI Web components, only the vendored Arc components listed in `docs/ui/design-system.md`, and UI Arc's motion rules.
- Verify no excluded stack or feature was reintroduced.
- Verify actual AWS costs against the budget ceiling.
- Verify every claim in the report has evidence.

## Output

Produce a findings-first report with severity, file/line references, reproduction steps and a concrete fix. Fix all safe defects, rerun affected tests, then report any remaining blocker. Do not claim deployment, scaling or failover success without captured AWS evidence.

Do not run destructive AWS actions without explicit approval.
