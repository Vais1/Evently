# Proposed repository structure

Inspect the existing repository before applying this layout. Preserve useful code and adapt names only when there is a clear reason.

```text
evently/
  apps/
    web/                         # TanStack Start + React
    api/                         # Hono API on Node.js
  packages/
    shared/                      # Shared types, schemas and API contracts
    ui/                          # Shared UI composition and tokens
  infrastructure/
    terraform/
      modules/
        network/
        security/
        load-balancer/
        compute/
        data/
        monitoring/
      stacks/
        persistent/
        ephemeral/
  docs/
    architecture/
    testing/
    operations/
  diagrams/
  pnpm-workspace.yaml
  package.json
  pnpm-lock.yaml
```

## Boundaries

- `apps/web` owns routes, SSR, page composition and browser interactions.
- `apps/api` owns API routes, validation, authorization, business rules and AWS SDK calls.
- `packages/shared` contains browser-safe contracts. Do not put server secrets or AWS SDK clients in it.
- `packages/ui` contains shared design tokens and reusable application-level UI where that reduces duplication.
- `infrastructure/terraform` owns AWS resources. Keep persistent data and temporary compute/network resources in separate state boundaries as described in `docs/infrastructure/terraform.md`.
- `docs` stores implementation decisions and real test evidence.

## Workspace rules

- Keep one root `pnpm-lock.yaml`.
- Avoid circular package dependencies.
- Keep environment parsing server-side.
- Keep browser-safe and server-only imports separate.
- Do not store uploads, session state or application records on EC2 local disks.
