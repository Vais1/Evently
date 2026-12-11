# Security and privacy controls

## Trust boundaries

1. Public browser to ALB.
2. ALB to EC2 application ports.
3. Hono to DynamoDB and S3 using the EC2 instance role.
4. Organizer browser to protected Hono routes.
5. Administrator to EC2 through Systems Manager.

## Security Group rules

| Group | Direction | Protocol/port | Source or destination |
|---|---|---|---|
| ALB-SG | Inbound | TCP 443 | Public internet |
| ALB-SG | Inbound | TCP 80 | Public internet; redirect only |
| ALB-SG | Outbound | TCP 3000, 4000 | EC2-SG |
| EC2-SG | Inbound | TCP 3000 | ALB-SG only |
| EC2-SG | Inbound | TCP 4000 | ALB-SG only |
| EC2-SG | Inbound | TCP 22 | None; SSH is not opened |
| EC2-SG | Outbound | TCP 443 | AWS service endpoints, Google OAuth, Systems Manager and required administration endpoints |

## IAM

Use an EC2 instance profile with least-privilege permissions for:
- DynamoDB `GetItem`, `Query`, `PutItem`, `UpdateItem`, `TransactWriteItems` and required table-description actions on `EventlyData` and its indexes.
- S3 `GetObject`, `PutObject` and scoped `DeleteObject` on required prefixes.
- Read-only access to `releases/` where needed.
- CloudWatch Logs stream creation and event writes to Evently log groups.
- Systems Manager managed-instance permissions for Session Manager.

Avoid broad `s3:*`, `dynamodb:*` or `AdministratorAccess` policies for the application role. Separate deployment permissions from runtime permissions.

## Application controls

- Validate every request.
- Enforce organizer allowlist and event ownership server-side.
- Use DynamoDB transactions for capacity and check-in invariants.
- Store only ticket token hashes.
- Use server-generated S3 object keys.
- Use HTTPS and TLS to AWS APIs.
- Keep cookies, OAuth tokens, passwords, raw ticket tokens and presigned URLs out of logs.
- Use synthetic personal data for test records.
- Keep secrets and Terraform state outside Git.
- Require IMDSv2.
- Use SSM Session Manager; no SSH ingress.
- EC2 needs outbound HTTPS for Google OAuth and Systems Manager as well as AWS services. The initial low-cost design allows outbound TCP 443; tighter egress controls require additional network design and cost review.

## Encryption

EBS root volumes use encrypted gp3. S3 uses SSE-S3. DynamoDB uses its default AWS-owned key at rest and TLS in transit. No customer-managed KMS key is added, to avoid unnecessary cost. Root volumes are deleted on instance termination.

## Personal data

The application stores attendee name and email only because these are needed for registration and attendance. Do not add identity documents, payment information or unrelated profile data. Remove test records not needed for the demo and follow the agreed post-assessment retention plan.

## Security tests

- Anonymous user cannot access organizer API routes.
- Non-allowlisted Google account cannot access organizer workspace.
- Organizer A cannot edit or check in tickets for Organizer B's event.
- S3 object cannot be downloaded anonymously.
- EC2 application ports are unreachable directly from the internet.
- An IAM operation outside the required table or bucket prefix is denied.
- Logs contain no raw ticket token, session cookie, OAuth secret or presigned URL.
