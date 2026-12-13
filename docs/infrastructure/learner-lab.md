# AWS Academy Learner Lab

The team deploys in an **AWS Academy Learner Lab**, not a normal AWS account. The lab is a sandbox with a fixed credit, temporary credentials and restricted IAM. Several design assumptions in the other documents (a Terraform-created IAM role, one long-lived operator login, a US$20 ceiling as the only limit) must be checked against it.

**Status of the facts below.** They come from AWS's Learner Lab guide (2021) and third-party course material, not from this course's own lab. Limits differ per course and change over time. Treat each row as *reported, verify in our lab*, and record the result in the checklist at the end.

## Reported constraints and their impact

| Topic | Reported behaviour | Impact on Evently |
|---|---|---|
| Regions | Only `us-east-1` and `us-west-2` are usable | Keep `us-east-1` as the proposed baseline until verified. Do not plan other Regions. |
| IAM | Roles, users and policies cannot be created; a pre-created `LabRole` and `LabInstanceProfile` are provided | Terraform cannot create the application instance role and scoped policies described in [../architecture/security.md](../architecture/security.md). Use the existing instance profile through a data source. Proposed in [../delivery/open-decisions.md](../delivery/open-decisions.md); needs approval before the IAM design changes. |
| Credentials | Temporary access key, secret and **session token** from the lab's AWS Details panel; they expire when the session ends (about 4 hours) | Operator-only. Refresh through Connect at the start of every session. The provider and CLI need `AWS_SESSION_TOKEN`. Never commit them or paste them into chat or MCP configuration. The application itself still uses the instance profile, never keys. |
| Session end | Running instances can be stopped when a session ends; restarting the lab restores access | Run each evidence session (scale-out, instance termination, backup restore) inside one lab session. Re-check target health and ASG state at the start of every session. Timestamp all evidence. |
| Budget | A fixed credit per student, often lower than US$20, shown in the lab | The effective ceiling is the **lower** of the lab credit and US$20. ALB, public IPv4 and EBS keep billing while instances are stopped, so tear down temporary resources between windows. |
| Service availability | Some services are restricted or behave differently | Verify ALB, Auto Scaling, DynamoDB, S3, gateway endpoints, CloudWatch, SSM Session Manager and ACM before designing around them. HTTPS needs an ACM certificate and a domain, which the lab may not support (see the OAuth entry in open-decisions). |

## Windows operator workflow

Start in the Evently root in a new PowerShell 7 window. Use the AWS Details panel of the active AWS Academy session. Check its account, time remaining and budget display. Do not use AWS login, IAM Identity Center, a personal profile or a second role as substitutes.

```powershell
pwsh -NoProfile -File .\scripts\aws\Evently-Lab.ps1 -Mode Connect
```

Enter each **value only** at its hidden prompt. Do not enter assignment lines, share keys with an agent, use shell arguments, record a transcript or save plaintext. Confirm the account and role returned by STS. Enter yes only for the intended Lab. Connect refreshes the saved session and starts the inspection. Repeat on expiry. Restart the Codex MCP connection after refreshing. Processes that were already running retain their previous credentials.

Windows encrypts the three SecureString fields with current-user DPAPI in `%LOCALAPPDATA%\Evently\Aws\learner.xml`. Only the operator account on this computer should run the helper. Code executing as that user can decrypt the record. Use a trusted checkout and close credential-bearing processes when finished. The launcher clears inherited AWS variables in its own process, excludes ordinary profiles and instance metadata and sets process credentials from the encrypted record. It leaves global AWS credentials and configuration alone. The record is replaced after successful verification, not automatically removed on expiry.

- Repeat the allowlisted reads with `pwsh -NoProfile -File .\scripts\aws\Evently-Lab.ps1 -Mode Inspect`. No raw response logs or debug mode. The operator sees the account and role locally. Share only redacted findings. An expired session requires Connect.
- For a dedicated operator CLI session use `pwsh -NoProfile -NoExit -File .\scripts\aws\Evently-Lab.ps1 -Mode Shell`. Exit immediately on any error. Only use authorized reads and close with `exit`. The proxy's read-only filter does not constrain the standalone CLI, Terraform or other child programs. Never print the process environment.
- Run `python scripts/aws/probe-mcp.py` for an isolated unsigned documentation check. Inspect requests the signed check after the CLI reads. It verifies read-only annotations and calls STS through MCP only if the proxy exposes a suitable tool. A missing tool is a limitation. Never drop the flag to force the call.

## Agent and tool setup verified locally on 13 December 2026

AWS CLI 2.43.7 was installed per-user with the signed AWS Windows installer. Terraform 1.17.3 for windows_amd64 was checked against HashiCorp SHA256SUMS. The standalone uv and uvx 0.13.15 are in `%USERPROFILE%\.local\bin`. An existing Hermes 0.12.3 installation may still resolve first outside the launcher. The launcher explicitly prefers the standalone binaries. Both Terraform stacks support [offline validation](terraform.md). No AWS deployment has been verified.

Codex 0.177.4 reads `.codex/config.toml` in this trusted workspace. Start it at the project root. The single server aws-mcp starts the same PowerShell script in Proxy mode. Signing and workload region are us-east-1. The endpoint is https://aws-mcp.us-east-1.api.aws/mcp. With a saved session the launcher requires SigV4. Without one it isolates other credential sources and uses --skip-auth. Both modes require --read-only. The official mcp-proxy-for-aws-cli is pinned to 1.8.0 because 2.0.1 rejected the Codex initialize handshake. Recheck tool discovery before changing it. The installed AWS Core plugin remains cached and disabled here to avoid duplicate servers.

The CLI setup wizard targets global installations. Instead, [Install-Skills.ps1](../../scripts/aws/Install-Skills.ps1) runs targeted add-skill commands under an isolated home, verifies the pinned [manifest](../../scripts/aws/skills.json) and copies only those skills into local project skill directories. Rerun with `pwsh -NoProfile -File .\scripts\aws\Install-Skills.ps1` after cloning. Existing differences stop verification. Official copies are ignored by Git. Project skills evently-project, evently-learner-lab and evently-aws-infrastructure remain versioned and synchronized.

Use the catalogue for guidance only. Multi-AZ examples often introduce NAT and private subnets. Instance profile examples create roles, DynamoDB examples can launch benchmarks and cost guides may query paid services. None of these actions is authorized. Use two public subnets, gateway endpoints, native Node and systemd, the approved Terraform design and the assignment cost model.

## Refreshing credentials from the browser

With the Lab page open in a Chromium browser and the AWS Details panel showing the AWS CLI block, `scripts/aws/Import-LabSession.ps1 -ProcessId PID -WindowId HWND -Mode Import` reads the three values through cua-driver and writes the same DPAPI record as Connect. It prints no values. Run it without `-Mode Import` to list the panel's buttons, and use `-Click TOKEN` to press Aws Details and Show. Then run Inspect.

## Verified in our Lab on 14 December 2026

| Topic | Observed |
|---|---|
| Regions | The Lab page permits us-east-1 and us-west-2. Reads in ap-southeast-1 were denied. us-east-1 is used. |
| IAM | Operator role voclabs. LabInstanceProfile contains LabRole. Policy simulation allowed DynamoDB, S3, SSM parameter and log actions for LabRole. No role can be created. |
| Limits | Instance types up to large, at most 9 running instances and 32 vCPUs. Domain registration is not allowed. |
| Explicit deny | `s3:GetBucketObjectLockConfiguration` (service control policy). See [terraform.md](terraform.md#release-procedure). |
| Explicit deny | `autoscaling:StartInstanceRefresh` (service control policy). Release updates use the [server update script](../../scripts/aws/Update-EventlyServers.ps1). |
| Network | Default VPC only before deployment. t3a.small offered in us-east-1a, b, c, d and f. |
| Session end | The Lab page states that running instances are stopped and restarted next session. An Auto Scaling group may replace stopped instances, and the load balancer keeps billing. Re-check at each session start. |
| Credit | US$5.60 of US$50 used before Evently resources, with a reporting delay of 8 to 12 hours. Four unrelated instances run in the account and also consume credit. |

## Evidence and outstanding checks

Codex returned all 21 expected skills and six read-only MCP tools in the workspace. Discovery included regional availability, task status, region listing, documentation retrieval and search, and skill retrieval. The real unsigned region call returned us-east-1. This proves neither account access nor deployment feasibility. No Lab credentials or profile were available during setup.

| Check | Current evidence and next decision |
|---|---|
| Identity and IAM | Pending STS, operator policies, LabRole, profile binding and attached policies. Verify PassRole and runtime access separately. No role creation probes. Existing profile use remains subject to LL-1. |
| Region and networking | Pending usable AZs and instance offerings, existing VPC CIDRs, subnets and S3/DynamoDB gateway endpoints. Enabled regions alone do not establish permission. |
| Services | Pending EC2, launch templates, ALB, target groups, ASG, DynamoDB, S3, CloudWatch alarms and logs, SSM nodes and sessions, ACM and quota reads. The helper reports counts or selected attributes. Denials and empty inventories have different meanings. |
| Deployment | Launch, IAM changes, certificate validation, actual Session Manager connectivity and restart behaviour remain untested. No Terraform mutation or paid probe. |
| Costs | Academy credit and prior spend unknown. Read the live Academy display separately. Compare US$9.20 with the lesser of available credit and US$20 minus prior project spend. Target US$0–10. Reprice in AWS Pricing Calculator before any approval. |

Record dated, redacted results and unresolved LL-1 through LL-4 in [open decisions](../delivery/open-decisions.md). Present the exact plan, account, Region, cost and remaining credit before requesting approval for any future mutation.
