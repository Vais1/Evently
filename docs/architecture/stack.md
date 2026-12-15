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
| UI library | Panel UI Web | Components and design system |
| Motion and selected components | UI Arc (`uiarc.dev`) | Motion rules, plus five vendored components where Panel UI has none or Arc is the documented pick |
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

## Installed baseline for Milestones 1–3

The workspace lockfile pins the resolved dependency tree. React and React DOM 19.3.1 render the UI. TanStack Start 1.170.1 and Router 1.171.0 own SSR and file routes. Vite 8.4.2 and its React plugin compile the client and server. Hono 5.0.2 uses the Node adapter 2.1.11 for HTTP. The AWS SDK v3 DynamoDB client and document client 3.1189.0 supply table operations, queries and transactions.

Arc [Input](https://uiarc.dev/components/input) and [Button](https://uiarc.dev/components/button) are copied from the public registry with foundation CSS, motion tokens and Motion 15.0.2. [Panel UI Web](https://panelui.dev/docs/web/installation) 0.21.0 provides the capacity meter. Tailwind CSS and its Vite plugin 4.3.5 compile its utilities. Tabler React 3.58.0 supplies per-icon modules. [qrcode.react](https://github.com/zpao/qrcode.react) 4.2.0 renders a local SVG without transmitting the ticket to an image service. jsQR is test-only.

Shared TypeScript validation runs at the API boundary and in the form. The workspace uses Node's test runner with tsx, Playwright Chromium for browser coverage and Biome for formatting and lint.

## Organizer and release dependencies

Better Auth 1.7.30 provides Google OAuth and encrypted sessions. qr-scanner 1.4.2 is loaded on demand and decodes camera frames locally. Sharp 0.35.6 decodes and re-encodes banners. AWS SDK v3 S3 and the request presigner handle private objects. The Node adapter serves built static files and delegates rendering to TanStack Start. The API process remains independent.

The public and organizer routes use locally bundled DM Sans Variable. The Vite build includes the selected Tabler modules in server output. Build-only plugins and the full icon package are no longer direct production dependencies. The operator backup utility uses the STS SDK for an explicit account check.
