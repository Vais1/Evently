# Evently system architecture

## Overview

Evently is a browser-based event registration and check-in application. The web interface and API are separate Node.js processes deployed together on every EC2 instance. The ALB routes browser page requests to TanStack Start and `/api/*` requests to Hono. Hono accesses DynamoDB and S3 through AWS SDK v3 using the EC2 instance profile.

![System context](../../diagrams/png/01-system-context.png)

## Application architecture

- React pages are served by TanStack Start on port 3000.
- Hono serves the API on port 4000.
- Better Auth handles organizer Google OAuth and stateless cookie sessions.
- Hono enforces the organizer email allowlist and event ownership.
- AWS SDK v3 accesses DynamoDB and S3 with temporary credentials from the EC2 instance role.
- CloudWatch receives infrastructure metrics and application logs.

![Application architecture](../../diagrams/png/02-application-architecture.png)

## Request routing

| ALB rule | Target group | Port | Health check |
|---|---|---:|---|
| `/api/*` | `evently-api` | 4000 | `/api/health` |
| Default | `evently-web` | 3000 | `/healthz` |
| HTTP 80 | Redirect | 443 | Requires domain and ACM certificate for HTTPS |

Both target groups use instance targets and are attached to the same ASG. Only healthy targets receive normal traffic.

## AWS topology

- Region baseline: `us-east-1`.
- VPC baseline: `10.20.0.0/16`.
- Two public subnets in separate AZs: `10.20.1.0/24` and `10.20.2.0/24`.
- Internet-facing ALB spans both subnets.
- ASG minimum 2, desired 2, maximum 3.
- One EC2 instance per AZ at the initial desired capacity.
- S3 and DynamoDB are regional managed services outside the VPC.
- S3 and DynamoDB gateway endpoints provide private service routing without a NAT Gateway.

![AWS deployment](../../diagrams/png/03-aws-deployment.png)

The EC2 instances have public addresses for outbound HTTPS/Systems Manager access in this cost-conscious design. Their application ports are not open to the internet: Security Groups accept ports 3000 and 4000 only from the ALB security group. SSH is not opened.

## Security boundaries

![Network security](../../diagrams/png/04-network-security.png)

- ALB-SG: inbound TCP 443; TCP 80 only to redirect to HTTPS.
- EC2-SG: inbound TCP 3000 and 4000 only from ALB-SG.
- No inbound TCP 22.
- EC2 uses an instance profile; no static AWS keys.
- S3 and DynamoDB requests use TLS.
- S3 Block Public Access is enabled.
- Organizer operations require a valid session, allowlisted email and event ownership.

## Data architecture

One DynamoDB table named `EventlyData` uses composite keys `pk` and `sk`. GSI1 supports published-event discovery and event attendee lists. GSI2 supports organizer event lists. A ticket item is keyed by a hash of the raw ticket token. An email claim item prevents duplicate registration for an event.

![DynamoDB data model](../../diagrams/png/05-dynamodb-data-model.png)

See `docs/architecture/data-model.md` for exact item keys, attributes, indexes and transaction requirements.

## Critical workflows

### Registration

Hono validates the event and attendee input, normalizes the email, generates a 128-bit token and hashes it for storage. One `TransactWriteItems` operation:
1. Increments `registeredCount` only if the event is published and below capacity.
2. Inserts the ticket item only if the ticket hash does not exist.
3. Inserts the event/email claim only if the claim does not exist.

All writes commit or none commit. The raw token is returned to the attendee as the ticket code/QR payload; only its hash is stored.

![Registration sequence](../../diagrams/png/06-registration-sequence.png)

### Check-in

Hono verifies organizer access and event ownership, hashes the scanned token, reads the ticket from the base table and submits a conditional transaction:
1. Change the ticket from `REGISTERED` to `CHECKED_IN` only if its current state is `REGISTERED`.
2. Increment the event's `checkedInCount` only for the matching event and owner.

Both writes commit or neither commits. Repeated scans cannot increment attendance again.

![Check-in sequence](../../diagrams/png/07-checkin-sequence.png)

## Interface structure

![Main screens](../../diagrams/png/08-interface-structure.png)

The public flow is event list → event details → guest registration → QR ticket. The organizer workspace contains event management, attendee list, scanner, manual code entry and CSV export. The dashboard numbers in the diagram are illustrative placeholders, not actual project data.

See `docs/ui/screens.md` for screen-level behaviour.

## Availability and scaling

The EC2 Auto Scaling Group (ASG) maintains two instances across two AZs and can scale to three at an average CPU target of 50%. ALB health checks remove unhealthy targets from normal routing. ELB health checks are enabled on the ASG so failed instances can be replaced. Initial health-check grace/warm-up is 180 seconds and must be tuned from observed startup time.

![Scaling and recovery](../../diagrams/png/09-scaling-recovery.png)

## Deployment workflow

Terraform source is formatted and validated, then a plan is reviewed for account, Region, resources and cost. Only after explicit approval are resources applied. The release is deployed to the ASG and verified through health checks, connectivity and scaling tests. Temporary compute and ALB resources are removed after the approved test window; required data and evidence are retained.

![Terraform workflow](../../diagrams/png/10-terraform-workflow.png)

## Architecture principles

1. Keep the AWS service set small and tied to assignment requirements.
2. Keep EC2 instances replaceable; do not store application data or files on instance disks.
3. Use DynamoDB for structured application records and S3 for file objects.
4. Use IAM roles and short-lived credentials, never static keys.
5. Make registration and check-in safe under concurrent requests.
6. Separate planned design from measured deployment evidence.
7. Track cost by active hours and remove temporary infrastructure only after approval.
