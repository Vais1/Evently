# Terraform infrastructure layout

## Proposed repository layout

```text
infrastructure/
  terraform/
    modules/
      network/
      security/
      load-balancer/
      compute/
      data/
      monitoring/
    stacks/
      persistent/
      ephemeral/
```

The exact module boundaries may be simplified if a smaller implementation is clearer. Avoid building a generic Terraform framework for this small assignment.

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

## Terraform resources to plan

- VPC, two subnets in different AZs, route tables, Internet Gateway and gateway endpoints.
- ALB, listeners, web/API target groups and health checks.
- ALB-SG and EC2-SG.
- Launch template, instance profile and role/policies.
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

## Safe workflow

```bash
terraform fmt -recursive
terraform init
terraform validate
terraform plan
```

Review the exact plan, account, Region, public IPv4 allocations and cost. **Do not run `terraform apply` or `terraform destroy` without explicit user approval.** After approval, apply only the reviewed plan. Capture outputs and evidence. Before teardown, confirm which persistent data must remain.

## Deployment release

Build the application once, publish a versioned release artifact to `releases/{version}/`, and configure the launch template/user data to retrieve the same release on each instance. Do not create different builds on each instance.
