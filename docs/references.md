# Official technical references

**Links checked:** 10 December 2026 (agent-tooling links added 12 December 2026). Always verify exact API details against the versions installed in the repository.

## Assignment and architecture

- [`product/assignment-requirements.md`](product/assignment-requirements.md) — condensed course brief and rubric (the lecturer's original PDF is not stored here).
- [`architecture/design-document.md`](architecture/design-document.md) — the rubric-reviewed architecture baseline in Markdown.

## UI Arc

- Introduction and component model: https://uiarc.dev/docs/introduction
- Installation: https://uiarc.dev/docs/installation
- Main site: https://uiarc.dev/
- AI/MCP endpoint: https://uiarc.dev/api/mcp

Arc UI components are copied into the application as source. Read the exact component page, API, CSS and accessibility/motion notes before installing.

## Panel UI Web

- Web collection: https://panelui.dev/docs/web
- Web installation: https://panelui.dev/docs/web/installation

Panel UI Web is for React in the browser. The documented setup uses Tailwind CSS 4 and shadcn theme tokens. Do not use `panelui-native` in this project.

## Tabler Icons

- Icon catalogue: https://tabler.io/icons
- React package: https://www.npmjs.com/package/@tabler/icons-react

## TanStack Start and Vite

- TanStack Start: https://tanstack.com/start/latest
- Node.js hosting: https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- Getting started: https://tanstack.com/start/latest/docs/framework/react/getting-started
- Execution model: https://tanstack.com/start/latest/docs/framework/react/guide/execution-model
- Vite: https://vite.dev/guide/

## Hono and Node.js

- Hono docs: https://hono.dev/docs/
- Hono Node.js guide: https://hono.dev/docs/getting-started/nodejs
- Hono Node server adapter: https://github.com/honojs/node-server
- Hono RPC: https://hono.dev/docs/guides/rpc

## Native development and delivery

- [DynamoDB Local v3](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html) and [Amazon Corretto 21](https://docs.aws.amazon.com/corretto/latest/corretto-21-ug/downloads-list.html)
- [TanStack Start hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting) and [Node Linux release checksums](https://nodejs.org/dist/v24.21.0/SHASUMS256.txt)
- [Sharp image limits](https://sharp.pixelplumbing.com/api-constructor/) and [QR Scanner](https://github.com/nimiq/qr-scanner)
- [Terraform validation](https://developer.hashicorp.com/terraform/cli/commands/validate) and [local backend](https://developer.hashicorp.com/terraform/language/backend/local)
- [IAM checks for DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis-iam.html)

## Better Auth

- Main docs: https://better-auth.com/docs
- Session management and stateless mode: https://better-auth.com/docs/concepts/session-management
- Hono integration: https://better-auth.com/docs/integrations/hono
- Google provider: https://better-auth.com/docs/authentication/google

Stateless mode has trade-offs around session revocation and cookie lifetime. Verify current stable documentation and test the exact Google OAuth flow.

## AWS DynamoDB

- DynamoDB developer guide: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html
- Transactions: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html
- Global secondary indexes: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
- Read consistency: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
- Condition expressions: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html
- Pricing: https://aws.amazon.com/dynamodb/pricing/

## AWS EC2, ALB, Auto Scaling and networking

- EC2: https://docs.aws.amazon.com/ec2/
- T instances and CPU credits: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances.html
- Unlimited mode: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode.html
- EC2 IAM roles and instance profiles: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/iam-roles-for-amazon-ec2.html
- Auto Scaling: https://docs.aws.amazon.com/autoscaling/ec2/userguide/
- Target tracking: https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html
- ALB target-group health checks: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
- VPC: https://docs.aws.amazon.com/vpc/
- Gateway endpoints: https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html

## AWS S3 and security

- S3 user guide: https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
- Block Public Access: https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html
- Encryption: https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingEncryption.html
- Presigned URL upload: https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
- IAM: https://docs.aws.amazon.com/IAM/latest/UserGuide/
- CloudWatch: https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/
- AWS Pricing Calculator: https://calculator.aws/

## Terraform

- Terraform docs: https://developer.hashicorp.com/terraform/docs
- AWS provider: https://registry.terraform.io/providers/hashicorp/aws/latest/docs
- S3 backend: https://developer.hashicorp.com/terraform/language/backend/s3

## AWS agent tooling and Learner Lab

- Agent Toolkit for AWS (quick start): https://docs.aws.amazon.com/agent-toolkit/latest/userguide/quick-start.html
- Plugins: https://docs.aws.amazon.com/agent-toolkit/latest/userguide/plugins.html
- Source (Apache-2.0): https://github.com/aws/agent-toolkit-for-aws
- [CLI setup wizard](https://docs.aws.amazon.com/cli/latest/reference/configure/agent-toolkit.html) and [skill management](https://docs.aws.amazon.com/cli/latest/reference/agent-toolkit/) — project uses a pinned selection staged with add-skill. Do not run the all-agent wizard over this configuration.
- [Windows AWS CLI installation](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), [temporary environment credentials](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html), [STS identity](https://docs.aws.amazon.com/cli/latest/reference/sts/get-caller-identity.html).
- [AWS MCP setup and SigV4](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/getting-started-aws-mcp-server.html), [MCP Proxy for AWS](https://github.com/aws/mcp-proxy-for-aws), [proxy releases](https://github.com/aws/mcp-proxy-for-aws/releases), [IAM troubleshooting](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/security_iam_troubleshoot.html).
- [uv installation](https://docs.astral.sh/uv/getting-started/installation/), [Terraform binary and checksums](https://developer.hashicorp.com/terraform/install), [AWS provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs).
- [PowerShell encrypted credentials on Windows](https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/export-clixml), [Claude Code MCP](https://code.claude.com/docs/en/mcp), [Codex MCP](https://developers.openai.com/codex/mcp/).
- AWS Academy Learner Lab: constraints and our checklist in [infrastructure/learner-lab.md](infrastructure/learner-lab.md).

## Agent documentation

- Claude Code: https://code.claude.com/docs/
- Claude Code memory and `AGENTS.md` import: https://code.claude.com/docs/en/memory
- Claude Code skills: https://code.claude.com/docs/en/skills
- Agent Skills overview: https://agentskills.io/
- AGENTS.md convention: https://agents.md/
- Codex CLI: https://github.com/openai/codex

## Reference discipline

Use official documentation first. Check the installed package version before copying examples. Do not paste large third-party documentation into the repository; link to the official source and record the relevant implementation decision.
