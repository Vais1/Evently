---
name: evently-learner-lab
description: Use for Evently AWS Academy sessions, credential refresh, AWS MCP authentication, read-only reconnaissance, LabRole and LabInstanceProfile constraints, quotas, credits and preflight decisions.
---

# Evently Learner Lab

Read AGENTS.md, docs/infrastructure/learner-lab.md and the LL-1 through LL-4 entries in docs/delivery/open-decisions.md. Apply these controls before any AWS skill recommends action.

## Start or refresh

1. The operator starts the course lab and checks the session timer and remaining credit in AWS Academy. Never ask for credentials in chat, logs, files or command arguments.
2. With no valid session, direct the operator to run `pwsh -NoProfile -File .\scripts\aws\Evently-Lab.ps1 -Mode Connect` privately at the repository root. Three hidden prompts accept the temporary key ID, secret and token. STS must succeed before replacing the local DPAPI record. Restart agent MCP connections after each refresh. Do not use SSO, static keys, an admin account or a replacement IAM identity.
3. With a valid record, run `pwsh -NoProfile -File .\scripts\aws\Evently-Lab.ps1 -Mode Inspect` for the bounded reads. Stop on expiry or unexpected identity. Never dump environment, SDK debug output, credentials, session tokens or raw proxy responses.
4. The single aws-mcp proxy uses us-east-1 and --read-only. An unsigned catalogue result establishes documentation connectivity only. Verify the signed tool list separately. If an account API tool is absent, report the limitation and use authorized CLI reads for inventory. Keep read-only enabled.

## Decide readiness

- Record date, masked account, assumed role, accessible AZs, instance offerings and regional restrictions. Enabled Regions may still be restricted. Keep us-east-1 unless evidence and explicit approval support a change.
- Check the existing profile binding, role policies where visible, SSM managed status, service inventory, gateway offerings and quotas. Distinguish operator permissions, iam:PassRole and EC2 runtime permissions. A successful list, empty result or denial proves only that particular outcome. Never test writes, create IAM objects, attach policies or bypass a denial.
- Check EC2/ASG, ALB, DynamoDB, S3, CloudWatch, SSM and ACM independently. List access cannot prove launch, HTTPS validation or Session Manager connectivity. Keep missing checks open.
- Use the smaller of remaining course credit and remaining US$20 project allowance. Target US$0–10. The US$9.20 scheduled estimate excludes unplanned costs. Reprice before provisioning. Avoid metered cost APIs. Record active hours and actual spend separately. Do not infer credits from IAM, STS or AWS billing.
- Never provision, apply, destroy or delete during discovery. Before a future change present the exact plan, account, Region, cost and credit evidence for separate explicit approval. Record unresolved conflicts in docs/delivery/open-decisions.md.
