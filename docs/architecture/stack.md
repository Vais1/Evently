# Evently technology stack

## Confirmed stack

| Layer | Selection | Responsibility |
|---|---|---|
| UI framework | React | Component and interaction model |
| Web framework | TanStack Start | Routing, SSR, loaders and web application |
| Build tooling | Vite | Development and production build |
| API | Hono | HTTP API, validation, authorization and business logic |
| Runtime | Node.js LTS | Runs web and API processes on EC2 |
| Package manager | pnpm | Workspace and reproducible dependency installation |
| Cloud database | Amazon DynamoDB | Events, registrations, tickets and check-in state |
| Data access | AWS SDK for JavaScript v3 | DynamoDB transactions and S3 operations |
| Object storage | Amazon S3 | Banners, exports, backups and release artifacts |
| Authentication | Better Auth, stateless Google OAuth | Organizer identity and sessions |
| Primary UI library | UI Arc (`uiarc.dev`) | Default application components |
| Specialist UI library | Panel UI Web | Select data-rich components only |
| Icons | Tabler Icons | Consistent icon system |
| Infrastructure as Code | Terraform | Repeatable AWS provisioning |

## Explicit exclusions

- No production RDS/PostgreSQL.
- No SQLite as the shared production database.
- No Drizzle ORM. DynamoDB is accessed directly with AWS SDK v3.
- No NAT Gateway.
- No PaaS-only deployment in place of EC2.
- No `panelui-native`; Evently is a browser-based React application.
- No extra component library unless an actual requirement justifies it.

DynamoDB Local may be used for local development and tests. It is not the production database.

## Runtime processes

| Process | Port | Health endpoint | Responsibility |
|---|---:|---|---|
| TanStack Start | 3000 | `GET /healthz` | SSR, public pages and organizer UI |
| Hono API | 4000 | `GET /api/health` | Business rules, Better Auth handler, DynamoDB and S3 |

Both processes run on every EC2 instance under a process supervisor such as systemd. Both instances use the same release and environment configuration. The ALB has separate target groups attached to the same Auto Scaling Group.

## Dependency selection rules

Before adding packages:

1. Inspect the existing repository and lockfile.
2. Check current official docs and Node compatibility.
3. Prefer the smallest dependency set that meets the requirement.
4. Record any new runtime dependency and why it is needed.
5. Do not install competing UI primitives or a SQL ORM for DynamoDB.

Validation, testing and QR-rendering libraries are implementation-level choices. Inspect the repository and current official docs before selecting them; do not introduce unnecessary dependencies.
