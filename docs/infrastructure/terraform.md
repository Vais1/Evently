# Terraform infrastructure layout

## Repository layout

```text
infrastructure/
  terraform/
    modules/
      network/
      edge/
      compute/
      data/
      monitoring/
    stacks/
      persistent/
      ephemeral/
```

The network module owns both security groups. Edge owns the ALB and listeners. The ephemeral root owns the profile lookup and the two log groups. [Persistent root](../../infrastructure/terraform/stacks/persistent/main.tf) and [ephemeral root](../../infrastructure/terraform/stacks/ephemeral/main.tf) use independent local backends and locked AWS provider versions.

## Persistent stack

Owns resources that should survive the temporary compute test windows:
- DynamoDB `EventlyData` table and GSI1/GSI2.
- Private S3 application bucket.
- S3 lifecycle and encryption/public-access configuration.

## Ephemeral stack

Owns resources that may be removed after approved test windows:
- VPC, subnets, Internet Gateway and route tables.
- S3 and DynamoDB gateway endpoints.
- ALB, target groups, listeners and security groups.
- EC2 launch template and Auto Scaling Group.
- CloudWatch alarms, dashboards and log groups where retention is not required.

Pass persistent-stack outputs into the ephemeral stack through reviewed inputs or remote-state outputs. Do not let destroying the ephemeral stack destroy the application data bucket or DynamoDB table.

## Resources for review

- VPC, two subnets in different AZs, route tables, Internet Gateway and gateway endpoints.
- ALB, listeners, web/API target groups and health checks.
- ALB-SG and EC2-SG.
- Launch template and existing instance profile lookup. LL-1 remains gated. Neither stack creates or modifies IAM identities or policies on roles.
- Auto Scaling Group min 2 / desired 2 / max 3.
- DynamoDB table and GSIs.
- S3 bucket, Block Public Access, encryption, TLS-only policy and lifecycle.
- CloudWatch log groups and alarms.

## State and secrets

- Terraform state must be encrypted, access-restricted and outside Git.
- A remote S3 backend requires a separately bootstrapped state bucket and a locking strategy. If the team uses local state initially, one designated operator owns it and the state file remains outside Git.
- Never commit `.tfstate`, plan files containing secrets, `.env` or credentials.
- Google OAuth and Better Auth secrets are supplied through protected server configuration or SSM SecureString.
- Application AWS permissions come from the EC2 instance profile.

## Offline verification

Run from the repository root with Terraform 1.17.3. These checks use registry downloads and a mocked AWS provider for plan-only tests. They need no AWS identity.

```powershell
terraform fmt -check -recursive infrastructure/terraform
foreach ($stack in 'persistent','ephemeral') {
    $dir = "infrastructure/terraform/stacks/$stack"
    terraform "-chdir=$dir" init -backend=false -input=false
    terraform "-chdir=$dir" validate
    terraform "-chdir=$dir" test
}
```

## Release procedure

1. From a clean checkout install the frozen pnpm lockfile, start the native database, run all [workspace checks](../../AGENTS.md#commands) and use `pnpm release`. This requires Python 3.12+, pnpm and internet access to the package registry and nodejs.org. [The packager](../../scripts/release.py) stages production dependencies with Linux x64 support, converts Windows junctions into relative archive links and includes the compiled API, shared JavaScript, Start server and assets. It verifies the Node 24.21.0 distribution checksum. The release excludes development environment files, operator tools, tests and Terraform state.
2. Check `python scripts/release.py --verify-only` and record the resulting SHA-256 together with the commit. Reserve a unique release name. The verifier counts both symbolic links and hard links. The artifact is local at `dist/evently.tar.gz`. A candidate archive must pass the member, runtime binary, image decoder, libvips and link checks before replacing the previous release. A future authorized operator uploads this exact file to `releases/<release>/evently.tar.gz` in the persistent bucket. Never overwrite a published version.
3. Verify the account and region using the [Lab runbook](learner-lab.md). Resolve LL-1 through LL-4 first. Use a separate protected state path for each stack on an encrypted volume outside Git and synchronized folders. A single operator must hold the state and protect backups. Initialize each real backend with `-backend-config="path=ABSOLUTE_PRIVATE_STATE_PATH"` during that separate phase. Keep plans and variable files there too.
4. Review the persistent inputs account_id and bucket_name. The bucket must be globally unique, private and in us-east-1. Create it once before the first plan with `aws s3api create-bucket --bucket NAME --region us-east-1`. The Lab service control policy denies `s3:GetBucketObjectLockConfiguration`, which the AWS provider calls whenever it manages `aws_s3_bucket`, so the module reads the bucket through a data source and manages its public access block, ownership, encryption, TLS-only policy and lifecycle. Terraform therefore cannot delete the bucket. The fixed EventlyData name must be free or have an approved migration/import decision. The table keeps deletion protection and `prevent_destroy`. Preserve both between windows.
5. For the ephemeral stack supply account_id, the persistent bucket_name, two verified zones, an Amazon Linux 2023 x86_64 ami_id supporting t3a.small, domain, us-east-1 certificate_arn, release and release_sha256. Keep detailed_monitoring disabled except during approved scaling tests. Set lab_profile_approved only after explicit LL-1 approval. The profile lookup must show LabRole. The fictitious inputs under offline tests are never deployment inputs.
6. Arrange a team-controlled DNS record pointing the public hostname to the ALB DNS output and an issued matching ACM certificate. DNS and certificate validation are external inputs. Register the exact google_callback output with Google. In an approved configuration session, supply one SSM SecureString named `/evently/runtime` containing a JSON object with GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, BETTER_AUTH_SECRET and ORGANIZER_EMAILS. Values are nonempty single-line strings without single quotes. Use a strong randomly generated session secret common to both hosts. Never place this JSON in Terraform variables, user data or Git.
7. Review the actual plan for each stack separately. Present the account, Region, changes, active hours, current calculator estimate, remaining credit and teardown scope before any authorization. No apply, destroy, release upload, parameter write or persistent-data deletion is authorized by the offline checks.

## Runtime and permission review

[Bootstrap](../../infrastructure/terraform/stacks/ephemeral/bootstrap.sh.tftpl) expects an AL2023 AMI with AWS CLI v2, SSM agent, Python 3, tar, curl and access to the Amazon Linux package repository. It downloads only the approved archive, verifies its digest before extraction and starts native evently-web and evently-api systemd services. The units use separate unprivileged users with a shared read-only release group. The web unit denies IPv4 metadata access through systemd. Verify cgroup support on the actual AMI. The API alone receives the protected runtime file. The static web server delegates pages to Start. In production the ALB routes API traffic separately. CloudWatch Agent follows the two service log files. Verify first-boot time against the 180-second grace period and inspect log rotation and target health on real instances.

Review effective operator permissions separately from runtime permissions. The operator needs the approved resource operations, iam:GetInstanceProfile and iam:PassRole for launching instances. Existing Auto Scaling service-linked role availability needs verification. Instance access must cover the following.

- EventlyData reads, queries and conditional writes including the actions underlying transaction items. Queries need the index ARNs.
- GetObject on releases, banners and exports. PutObject on banners and exports. DeleteObject only for safe banner cleanup.
- GetParameter on the runtime parameter and decrypt access if using a customer-managed key. Session Manager managed node permissions and CloudWatch log stream creation and writes to /evently/web and /evently/api.
- No backup, policy editing or deployment permissions are needed by the application. Do not broaden a Lab role. Record excess or missing permissions for review.

Use SSM to inspect unit status, ALB target groups, CloudWatch alarms and the dashboard. Verify Google state completion across different nodes, a registration under load, a repeated scan, a signed banner and CSV, replacement, scale-out and scale-in. Roll back by reviewing a new plan pointing to the prior release and checksum. The Learner Lab denies instance refresh, so a release apply changes only the launch template: then run `scripts/aws/Update-EventlyServers.ps1` in a Lab shell, which replaces one instance at a time and checks every current instance in both target groups. On timeout it requests the previous version for future launches only and stops. Inspect the mixed fleet, recover target health and reconcile the Terraform plan before resuming. Never terminate all replacement nodes together. Remove temporary infrastructure only with separate approval and retain the persistent state.

## Logical backup drill for a future approved window

Pause all writes on every instance. A separate operator verifies STS, account, Region, costs and permissions, then sets EVENTLY_REVIEWED_ACCOUNT, EVENTLY_BUCKET and EVENTLY_MAINTENANCE=writes-paused in a private process. The operator entrypoint verifies STS account equality before constructing storage clients with the same credentials. This does not grant permission or independently verify the write pause. The [operator command](../../apps/api/ops/run.ts) is deliberately excluded from the release. Run `pnpm --filter @evently/api exec tsx ops/run.ts backup` only after authorization. It reads every page consistently and stores gzip JSON under backups with a conditional S3 write. This in-memory drill is sized for coursework.

Restore only to an approved, pre-created empty table with the same schema and an EventlyRestore- suffix identifier. Supply `restore BACKUP_KEY EventlyRestore-UNIQUE_ID` instead of the backup argument. The tool validates key uniqueness, ticket and email claim relationships and event counters before the first write, refuses the production table, never overwrites a record and verifies all rows. A partial restore needs a fresh empty target. Record counts and verification status without personal data. Resume writes and obtain separate approval for eventual test-table cleanup.
