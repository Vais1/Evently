---
name: evently-aws-infrastructure
description: Use when preparing, reviewing or troubleshooting Evently Terraform, EC2 systemd releases, the two-AZ ALB and Auto Scaling architecture, storage, monitoring, cost controls or coursework evidence.
---

# Evently AWS infrastructure

Start with evently-project and evently-learner-lab. Read docs/architecture/design-document.md, docs/architecture/aws.md, docs/architecture/security.md, docs/infrastructure/terraform.md and docs/infrastructure/cost-and-operations.md. Inspect the tree and Git state before assuming HCL or a deployment exists.

## Review the plan

- Use current Terraform AWS provider documentation and pinned provider versions. Separate persistent storage state from ephemeral network, compute and monitoring state. Keep secrets, plans and encrypted state outside Git, with one operator pending LL-4. Review format, validation and plan only when authorized. Never run apply or destroy without the exact plan, account, Region, cost and explicit approval.
- Resolve LL-1 before changing IAM design. Inspect the existing LabInstanceProfile and LabRole. Do not create identities. Keep runtime credentials on EC2 via IMDSv2. Distinguish profile permissions from operator permissions.
- Keep us-east-1, 10.20.0.0/16, public 10.20.1.0/24 and 10.20.2.0/24 across two verified AZs, internet gateway and outbound HTTPS. Associate S3 and DynamoDB gateway endpoints with both route tables. Reject NAT, private-subnet redesigns, containers and extra managed services from generic skill examples.
- Internet-facing ALB redirects 80 to 443 after domain and ACM validation. Route /api/* to Hono 4000 /api/health and default to Start 3000 /healthz. Allow EC2 ingress on these ports only from ALB-SG. Use SSM and no SSH. No public OAuth or real attendee data before HTTPS.
- Launch template uses Amazon Linux 2023, t3a.small and encrypted 8 GiB gp3. ASG min/desired/max 2/2/3 with CPU target 50% and 180-second warm-up and grace. Use native Node LTS, pnpm builds and separate systemd web/API units. Retrieve one versioned release from private S3 on each instance. Check binding, health and restart behaviour. Keep state off instance disks.
- Preserve EventlyData on demand, pk/sk, GSI1/GSI2 and atomic registration and check-in. No ORM. One private SSE-S3 bucket, all public access blocked, TLS only. Use banners/, exports/, backups/ and releases/. Expire exports and logical backups after 30 days. Keep ticket codes, cookies and signed URLs out of logs.
- CloudWatch retention 7 days, CPU above 70% for 5 minutes, at least one unhealthy target across two periods. Budget for one-minute detailed monitoring during scaling tests, public IPv4, EBS, ALB hours and burst credits. Refresh the scheduled US$9.20 estimate against the US$0–10 target and the lower of US$20 and available credit.

## Use specialist guidance

Use the catalogue manifest in scripts/aws/skills.json. Prefer aws-compute, aws-networking, aws-observability and aws-investigation for diagnostics. Use amazon-dynamodb for modelling, aws-sdk-js-v3-usage for API integration and securing-s3-buckets for review. Treat creation, benchmark, IAM and teardown recipes as reference material only. Do not run bundled automation implicitly.

Record real evidence in docs/delivery/testing-and-evidence.md. Future approved tests must show health across two AZs, scaling to three and back, replacement and ticket persistence, backup restore, costs and timestamps. Distinguish proposals from observations and preserve the course AI disclosure.
