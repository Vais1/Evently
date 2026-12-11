# Architecture and Design Document (baseline)

Markdown record of the rubric-reviewed **Evently Architecture and Design Document** (CSC3074 Cloud Computing, Muhammad Awais Ghaffar and Aaryan, 10 December 2026). It replaces the original DOCX/PDF, which are no longer kept in this repository. It is the agreed architecture baseline.

- Topic-level detail lives in the sibling files; this document is the single narrative that ties them together and carries the submission-facing justifications.
- It is a **design**. Nothing in it claims that AWS resources are deployed, tested or billed.
- Superseded: an earlier 41-page draft (older cost assumptions) and the earlier CloudDocs project kits (a different app on PostgreSQL/Drizzle). Do not use either.
- Diagram mapping: the original figures correspond to [`03-aws-deployment`](../../diagrams/png/03-aws-deployment.png) (Figure 1), [`05-dynamodb-data-model`](../../diagrams/png/05-dynamodb-data-model.png) (Figure 2), [`06-registration-sequence`](../../diagrams/png/06-registration-sequence.png) (Figure 3) and [`07-checkin-sequence`](../../diagrams/png/07-checkin-sequence.png) (Figure 4). See [diagrams.md](diagrams.md).

## 1. Project scope and requirements

Evently is a web application for small events. Organizers publish events, set attendance limits and manage registrations. Attendees register with name and email, receive a QR ticket and present it at entry. The organizer records attendance and exports a CSV report.

### 1.1 Functional scope

| User | Function | Acceptance criteria |
|---|---|---|
| Attendee | Discover and register | Only published events appear. A full or closed event rejects new registrations; duplicate email registrations are blocked. |
| Attendee | Digital ticket | A successful registration returns a unique QR token and a printable ticket. |
| Organizer | Manage events | Authorized organizers create, edit, publish and close their own events and upload a banner. |
| Organizer | Check-in | Scan a QR ticket or enter its code manually. A valid ticket can be checked in only once. |
| Organizer | Reports | View capacity and attendance totals, list attendees and download a CSV export. |

Payments, notifications, attendee accounts, seat selection and waitlists are outside the first release. Organizers sign in; attendees do not need accounts.

### 1.2 Assignment requirements → design response

| Course requirement | Design response |
|---|---|
| Cloud VM and object storage | Two EC2 instances host the application; S3 stores event banners, exports and backups. |
| Cloud database | DynamoDB stores events, registration records and check-in status. |
| Load balancing and Auto Scaling | ALB routes to healthy instances; ASG target tracking adds or removes capacity. |
| Availability | EC2 instances and ALB span two separate Availability Zones. |
| IAM, security and monitoring | Instance profile, security groups, TLS and CloudWatch metrics and alarms. |
| Operational evaluation | Validate EC2-to-S3/DynamoDB connectivity; demonstrate scale-out, scale-in and instance replacement. |

The scope addresses the mandatory components and the architecture rubric ([assignment-requirements.md](../product/assignment-requirements.md)). For the 8% Architecture Document assessment: the figures cover deployment, data structure and the two critical workflows; sections 2.1, 3.1 and 6 justify infrastructure, technology and security choices; section 8 provides the cost model and controls. Evently is a variant of the booking/reservation idea in the brief's Appendix 2; confirm the scope with the lecturer if approval has not already been obtained.

## 2. AWS deployment architecture

![AWS deployment topology](../../diagrams/png/03-aws-deployment.png)

The ALB is the public entry point and spans both public subnets. Each EC2 instance runs the same release. Application records and files are held outside the instances, so any healthy node can process a request. DynamoDB and S3 are regional services outside the VPC.

### 2.1 Infrastructure configuration and rationale

| Component | Configuration and rationale |
|---|---|
| Region | `us-east-1` is the agreed default and pricing baseline. Singapore is closer to Malaysia and may reduce latency; the trade-off is acceptable for the small assessment workload and should be checked in response-time tests. |
| EC2 | Amazon Linux 2023, `t3a.small` (2 vCPU, 2 GiB RAM), 8 GiB encrypted gp3. Each node runs both Node processes, so 2 GiB gives more headroom than a 1 GiB micro instance. At US$0.0188/hour two nodes remain affordable. T3a is burstable; monitor CPU credits. |
| ALB / ASG | The ALB terminates HTTPS, routes `/api/*` to Hono and other paths to TanStack Start, and checks target health. The ASG maintains two instances across two AZs, scales to three at a 50% CPU target, and can scale back in. |
| Data services | DynamoDB on-demand avoids a continuously running database instance; conditional transactions enforce capacity, unique email registration and single-use tickets. S3 stores banners, exports, release files and logical backups outside EC2. |
| Networking | Two public subnets host the ALB and EC2. Security groups allow application ports only from the ALB. S3 and DynamoDB gateway endpoints avoid a NAT Gateway; public EC2 addresses provide outbound access for OAuth and Systems Manager. |
| IAM / security | An EC2 instance profile provides short-lived credentials. The application role is limited to the Evently table/indexes, required S3 prefixes and CloudWatch logs. Separate security groups restrict inbound traffic to the ALB-to-application path. |
| Monitoring | CloudWatch records CPU/credit usage, ALB target health, request errors and application logs. CPU and unhealthy-target alarms provide evidence for scaling and instance-replacement tests. |

Detail: [aws.md](aws.md), [security.md](security.md).

## 3. Application and interface design

The web interface and API are separate Node.js processes on every EC2 instance. The ALB routes `/api/*` to Hono and other paths to TanStack Start. Both run under systemd, use the same release and expose independent health endpoints. Browser requests share one HTTPS origin.

### 3.1 Technology choices

| Layer | Selection | Reason |
|---|---|---|
| Web | React, TanStack Start, Vite | TanStack Start adds routing, SSR and Node hosting; Vite builds the React app. |
| API | Hono, Node.js LTS | A separate Hono process provides an independently routed API and health check. |
| Identity | Better Auth (Google OAuth) | Stateless signed/encrypted cookies avoid an auth database for a small organizer allowlist; individual sessions cannot be revoked server-side. |
| Data | AWS SDK for JavaScript v3 | Direct DynamoDB transactions and S3 APIs fit the NoSQL design; no SQL ORM is needed. |
| UI | UI Arc, Panel UI Web, Tabler | UI Arc primitives, Panel UI data components and Tabler icons have distinct roles. |
| Build / infra | pnpm, Terraform | pnpm lockfiles make installs reproducible; Terraform versions the AWS infrastructure. |

TanStack Start and Hono both run on Node.js. Better Auth supports stateless session management through signed/encrypted cookie sessions. Detail: [stack.md](stack.md), [authentication.md](authentication.md).

### 3.2 Screens and navigation

| Public pages | Organizer workspace |
|---|---|
| Event list → event details → registration → ticket | Sign-in → event list → event management |
| Registration form: name, email, capacity/error state | Event form, banner upload, publish/close actions |
| Ticket: QR, code, event details, print/save | Attendee table, check-in scanner, manual entry, report download |

The public flow is mobile-friendly. Forms provide inline validation, loading and empty states, with accessible labels and keyboard focus. QR camera access requires HTTPS; manual code entry is the fallback. Detail: [../ui/screens.md](../ui/screens.md).

### 3.3 API boundaries

| Routes (under `/api`) | Responsibility |
|---|---|
| `/events`, `/events/:id`, `/events/:id/registrations` | Public event listing, event details and guest registration. |
| `/auth/*`, `/organizer/events/*`, `/organizer/events/:id/check-ins` | Organizer OAuth, owner-checked event management, attendee queries and ticket check-in. |
| `/health` (API), `/healthz` (web) | Independent readiness endpoints for the Hono API and TanStack Start web process. |

Detail: [api-contracts.md](api-contracts.md).

## 4. Data and object storage design

![DynamoDB item types and key structure](../../diagrams/png/05-dynamodb-data-model.png)

`EventlyData` uses a composite primary key (`pk`, `sk`). Event and registration data are separate items. An email claim gives each event a unique normalized-email key. The QR token is **128 random bits encoded as a human-readable Base32 string**; only its SHA-256 hash is stored. The same string is used for QR and manual entry.

### 4.1 Access patterns

| Operation | Key or index |
|---|---|
| Read event / capacity | `GetItem`: `EVENT#eventId` / `META`; strong consistency for critical reads. |
| Public event listing | GSI1: `PUBLIC#PUBLISHED` / `START#time#eventId`. |
| Attendees for an event | GSI1: `EVENT#eventId` / `REG#time#registrationId`. |
| Organizer event listing | GSI2: `ORGANIZER#ownerId` / `CREATED#time#eventId`. |
| Ticket validation | `GetItem`: `TICKET#tokenHash` / `META`; strong consistency. |
| Prevent duplicate registration | Conditional `PutItem` on `EVENT#eventId` / `EMAIL#emailHash`. |

Secondary indexes are eventually consistent only; the public list and attendee table may briefly lag. Registration and check-in decisions use base-table conditional transactions, never GSI counts. Detail: [data-model.md](data-model.md).

### 4.2 S3 storage

| Prefix | Contents and access |
|---|---|
| `banners/{eventId}/` | Validated JPEG/PNG, max 5 MiB. Server-generated keys; API stores the key on the event item. Public published-event banners are delivered through short-lived signed URLs. |
| `exports/{eventId}/` | Organizer-only CSV files; short-lived signed downloads; 30-day lifecycle expiry. |
| `backups/{timestamp}/` | Compressed logical table backup; restricted access; 30-day expiry. |
| `releases/{version}/` | Versioned application artifact; read-only to the EC2 launch role. |

The bucket blocks public access, uses SSE-S3 and denies non-TLS requests. Banner replacement writes the new object before updating DynamoDB; failed updates are cleaned up. CSV generation escapes spreadsheet formula prefixes and never exposes private exports publicly. Detail: [object-storage.md](object-storage.md).

## 5. Registration and check-in workflows

### Registration

![Registration sequence](../../diagrams/png/06-registration-sequence.png)

Hono validates the event and normalized email, then generates a ticket token. A single `TransactWriteItems` operation increments `registeredCount` if the event is published and below capacity, inserts the unique ticket item and inserts the unique email claim. If any condition fails, none of the three changes is committed. Return HTTP 409 for duplicates or full/closed events. The attendee saves the ticket; if the response is lost, the organizer can locate the registration and verify the attendee at entry.

### Check-in

![Check-in sequence](../../diagrams/png/07-checkin-sequence.png)

Hono first verifies the organizer session and hashes the scanned token. It reads the registration, confirms the requested event matches, then atomically changes the ticket from `REGISTERED` to `CHECKED_IN` and increments the event `checkedInCount`. The event update requires a matching `ownerId`; the registration update requires the expected event and prior status. A repeat scan returns an already-checked-in result without incrementing the counter. The organizer can also look up a registration and check it in after verifying identity; the same conditional update applies.

## 6. Security, availability and monitoring

### 6.1 Security controls

| Boundary | Control |
|---|---|
| Internet → ALB | TCP 443 from internet; TCP 80 redirects to HTTPS. ACM certificate for a team-controlled hostname. |
| ALB → EC2 | Only ALB-SG may access TCP 3000 and 4000 on EC2-SG. No inbound SSH. EC2 public IPv4 is used for outbound access. |
| EC2 → AWS services | TLS 443; gateway endpoint policies and IAM restrict the table, indexes and S3 prefixes. SSM Session Manager for administration. |
| Organizer access | Better Auth Google OAuth, verified email allowlist, short-lived encrypted cookies, shared secret on both nodes. Hono checks ownership for every protected operation. |
| Personal data | Name and email only; test with synthetic records. Do not log credentials, ticket tokens, cookies or signed URLs. Delete data when assessment concludes. |
| Data at rest / in transit | EBS root volumes use encrypted gp3. S3 uses SSE-S3. DynamoDB uses its default AWS-owned key for encryption at rest; DynamoDB API traffic uses TLS. No customer-managed KMS key is added, to avoid unnecessary cost. |

The instance profile grants only: DynamoDB `GetItem`, `Query`, `PutItem`, `UpdateItem`, `TransactWriteItems` on the Evently table and indexes; S3 `GetObject`, `PutObject` and scoped `DeleteObject` on application prefixes; read-only `GetObject` for `releases/`; CloudWatch log writes; and `AmazonSSMManagedInstanceCore` for administration. Secrets live outside Git in protected configuration or SSM SecureString. IMDSv2 is required. Detail: [security.md](security.md).

### 6.2 Scaling and recovery

![Scaling and recovery](../../diagrams/png/09-scaling-recovery.png)

The ASG maintains two nodes, initially one per AZ. Use average CPU target tracking at 50%, a 180-second initial warm-up/grace period and ELB health checks. A failed instance is replaced, and the ALB stops sending normal traffic to unhealthy targets. Use one-minute EC2 monitoring during scaling tests for faster decisions. Keep CPU stress short to limit surplus-credit charges; adjust based on observed results.

### 6.3 Monitoring and backup

| Signal | Initial condition or use |
|---|---|
| `CPUUtilization` / `CPUCreditBalance` | High CPU alarm above 70% for 5 minutes; inspect credits and ASG activity. |
| ALB `HealthyHostCount` / `UnHealthyHostCount` | Alarm on unhealthy target for two consecutive periods; inspect both target groups. |
| ALB request count, response time, 5xx | Record performance and failures during load and recovery tests. |
| Application logs | CloudWatch web/API logs; request ID, route template, status and error category. Retain 7 days. |

Before testing, pause writes and export table records to encrypted S3; verify a restore into a temporary table and delete it after the test. This is a logical backup, not point-in-time recovery. Regional disaster recovery is outside the budget and scope.

## 7. Deployment and validation plan

### 7.1 Implementation phases

| Phase | Work and deliverable |
|---|---|
| 1. Application foundation | pnpm workspace, TanStack Start/Hono, shared schemas, health endpoints; local builds. |
| 2. Data and core workflows | DynamoDB Local, event/registration/check-in transactions, S3 adapter, organizer UI. |
| 3. Cloud deployment | Terraform network, IAM, ALB, ASG, data services and alarms. Deploy one versioned release; verify healthy targets in both AZs. |
| 4. Evaluation | Run functional, concurrency, security and scaling tests; retain evidence and bill; remove temporary resources after the agreed access window. |

Use separate Terraform state for persistent data and temporary compute/network resources. Keep state encrypted and outside Git; restrict deployment access to one operator or use a locked remote S3 backend; review `terraform plan` before applying or destroying. Use a team-controlled domain and ACM certificate for HTTPS before OAuth, the scanner or real attendee data. Build the release once; the launch template retrieves it from S3. Root volumes are deleted on termination. Detail: [../infrastructure/terraform.md](../infrastructure/terraform.md), [../delivery/implementation-plan.md](../delivery/implementation-plan.md).

### 7.2 Test and evidence matrix

| Test | Expected result / evidence |
|---|---|
| Registration and capacity | Concurrent requests for the last seat produce exactly one success. |
| Duplicate email | Rejected; counter remains correct. |
| Check-in concurrency | Two scans of the same ticket across instances yield one successful update and one rejection. Verify counter and timestamps. |
| Cloud connectivity | From EC2 with its role: create event, upload banner to S3, store object key in DynamoDB, register and export CSV to S3. Capture API results, object and item records. |
| Access restrictions | Reject non-owner event requests, unauthenticated admin requests and anonymous S3 object access; capture a denied IAM operation. |
| Load and scaling | Generate controlled CPU load on both instances. Record CloudWatch, ASG scale-out to 3 and scale-in to 2, ALB health and request results. |
| Instance failure / persistence | Terminate one test instance. Verify the remaining target serves traffic, the ASG replaces capacity and an existing ticket still works. Capture timestamps and logs. |
| Backup / restore | Restore the logical export to a temporary table; compare sample records and counts. |

Detail and checklist: [../delivery/testing-and-evidence.md](../delivery/testing-and-evidence.md).

### 7.3 Responsibilities and submission

Muhammad Awais Ghaffar leads infrastructure, security and monitoring; Aaryan leads application data and API integration. Both contribute to frontend, testing and documentation. Maintain individual Git commits. For Week 16 include actual test evidence, cost records, application URL, test credentials, read-only IAM access, repository link and the AI-use disclosure. See [../product/team-plan.md](../product/team-plan.md).

## 8. Cost estimate and controls

The assignment recommends US$0–10 and sets US$20 as the maximum. The estimate uses public on-demand prices in `us-east-1` and assumes 60 hours of deployment across six weeks, plus two additional instance-hours for the scale-out test: **122 EC2 instance-hours**, 60 ALB hours and **242 public-IPv4 address-hours** (two ALB and two EC2 addresses for 60 hours, plus one EC2 address for two hours). No Free Tier credits or account-specific discounts are assumed.

The full line-item table (total **US$9.20** including 20% contingency) is in [../infrastructure/cost-and-operations.md](../infrastructure/cost-and-operations.md). The 60-hour budget is a deployment schedule, not a monthly subscription; continuous operation would cost substantially more.

### 8.1 Budget controls

Develop locally. Reserve about 40 hours for integration and scaling tests and 20 hours for rehearsal, marking and demonstration. Confirm the lecturer's access window before teardown. After approved windows, destroy the ALB and ASG; remove root volumes and verify released public IPs. Keep only necessary S3 and DynamoDB data. Set billing alerts at US$10 and US$15 and inspect charges after each session; alerts do not automatically cap spending.

Confirm the estimate in AWS Pricing Calculator before provisioning. Additional ALB addresses, longer marking access, CPU surplus, logs, cross-AZ transfer, taxes and domain registration may increase cost. Use an existing controlled hostname to avoid new domain expense. **No cloud resources have been deployed or billed by this design.**

## References (as cited in the original document)

AWS documentation: [CloudWatch pricing](https://aws.amazon.com/cloudwatch/pricing/) · [DynamoDB pricing](https://aws.amazon.com/dynamodb/pricing/) · [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html) · [EBS pricing](https://aws.amazon.com/ebs/pricing/) · [EC2 T3 instances](https://aws.amazon.com/ec2/instance-types/t3/) · [DynamoDB read consistency](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html) · [ELB pricing](https://aws.amazon.com/elasticloadbalancing/pricing/) · [Gateway endpoints](https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html) · [S3 pricing](https://aws.amazon.com/s3/pricing/) · [VPC pricing](https://aws.amazon.com/vpc/pricing/) · [DynamoDB encryption at rest](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/EncryptionAtRest.html) · [Target tracking scaling](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html)

Frameworks: [Better Auth session management](https://better-auth.com/docs/concepts/session-management) · [Hono on Node.js](https://hono.dev/docs/getting-started/nodejs) · [TanStack Start hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting)

Course: CSC3074 Course Team. (n.d.). *Cloud Computing CSC3074 final group project: Scalable application architecture* [Course assignment]. Condensed in [../product/assignment-requirements.md](../product/assignment-requirements.md).
