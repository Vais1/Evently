# AWS Academy Learner Lab

The team deploys in an **AWS Academy Learner Lab**, not a normal AWS account. The lab is a sandbox with a fixed credit, temporary credentials and restricted IAM. Several design assumptions in the other documents (a Terraform-created IAM role, one long-lived operator login, a US$20 ceiling as the only limit) must be checked against it.

**Status of the facts below.** They come from AWS's Learner Lab guide (2021) and third-party course material, not from this course's own lab. Limits differ per course and change over time. Treat each row as *reported, verify in our lab*, and record the result in the checklist at the end.

## Reported constraints and their impact

| Topic | Reported behaviour | Impact on Evently |
|---|---|---|
| Regions | Only `us-east-1` and `us-west-2` are usable | The `us-east-1` baseline is allowed. Do not plan other Regions. |
| IAM | Roles, users and policies cannot be created; a pre-created `LabRole` and `LabInstanceProfile` are provided | Terraform cannot create the application instance role and scoped policies described in [../architecture/security.md](../architecture/security.md). Use the existing instance profile through a data source. Proposed in [../delivery/open-decisions.md](../delivery/open-decisions.md); needs approval before the IAM design changes. |
| Credentials | Temporary access key, secret and **session token** from the lab's AWS Details panel; they expire when the session ends (about 4 hours) | Operator-only. Re-export at the start of every session. The provider and CLI need `AWS_SESSION_TOKEN`. Never commit them or paste them into chat or an MCP server. The application itself still uses the instance profile, never keys. |
| Session end | Running instances can be stopped when a session ends; restarting the lab restores access | Run each evidence session (scale-out, instance termination, backup restore) inside one lab session. Re-check target health and ASG state at the start of every session. Timestamp all evidence. |
| Budget | A fixed credit per student, often lower than US$20, shown in the lab | The effective ceiling is the **lower** of the lab credit and US$20. ALB, public IPv4 and EBS keep billing while instances are stopped, so tear down temporary resources between windows. |
| Service availability | Some services are restricted or behave differently | Verify ALB, Auto Scaling, DynamoDB, S3, gateway endpoints, CloudWatch, SSM Session Manager and ACM before designing around them. HTTPS needs an ACM certificate and a domain, which the lab may not support (see the OAuth entry in open-decisions). |

## Verification checklist (run in our lab, record results)

Do the read-only checks first. None of these require `terraform apply`.

- [ ] Lab credit shown in the console and its size compared with US$20.
- [ ] Regions: `us-east-1` console loads and resources can be listed.
- [ ] `LabInstanceProfile` exists; attached policies allow DynamoDB, S3 and CloudWatch Logs as needed.
- [ ] `iam:CreateRole` is denied (confirms the constraint).
- [ ] ALB, Auto Scaling Group and launch template can be created (Console test or approved plan).
- [ ] SSM Session Manager works with the lab instance profile (no SSH is opened).
- [ ] ACM certificate can be requested and validated for the team domain, or HTTPS must be handled another way.
- [ ] Behaviour of the ASG and ALB when a session ends and restarts.

## Rules for agents in the lab

- Terraform and the AWS CLI use the operator's temporary credentials from environment variables; never write them to a file in the repository.
- The AWS MCP server runs with `--skip-auth` (documentation and skills only). Do not give any agent-connected MCP server lab credentials.
- `terraform apply`, `terraform destroy` and data deletion still require explicit approval after the exact plan, account, Region and remaining credit are shown.
- Do not invent lab limits. If a limit is unknown, add it to the checklist above.
