# AWS architecture and deployment baseline

## Region and network

| Resource | Baseline |
|---|---|
| Region | `us-east-1` |
| VPC | `10.20.0.0/16` |
| Public subnet A | `10.20.1.0/24` in one AZ |
| Public subnet B | `10.20.2.0/24` in a different AZ |
| Internet Gateway | Attached to VPC |
| S3 gateway endpoint | Associated with both public subnet route tables |
| DynamoDB gateway endpoint | Associated with both public subnet route tables |
| NAT Gateway | Excluded to avoid recurring hourly and data-processing charges |

Select two AZs actually available in the account and Region at deployment time. Do not assume AZ letter-to-physical-zone mapping is identical across accounts.

Region trade-off: Singapore is closer to Malaysia and may reduce latency, but `us-east-1` is the agreed default and pricing baseline. The difference is acceptable for the small assessment workload; check it in response-time tests.

## Compute

- Amazon Linux 2023.
- `t3a.small`, 2 vCPU and 2 GiB memory.
- 8 GiB encrypted gp3 root volume.
- Same versioned application release on every instance.
- TanStack Start on TCP 3000; Hono on TCP 4000.
- Both processes managed by systemd or an equivalent supervisor.
- No user files, application records or instance-specific session state on EC2 disks.
- IMDSv2 required.

T3a is burstable and launches in Unlimited mode by default. Monitor CPU credit balance and avoid sustained stress tests that create surplus-credit charges.

## ALB

- Internet-facing Application Load Balancer across both public subnets.
- Listener TCP 80 redirects to HTTPS 443.
- HTTPS requires a team-controlled domain and ACM certificate.
- `/api/*` forwards to `evently-api` on port 4000.
- Default rule forwards to `evently-web` on port 3000.
- Web health check: `/healthz`.
- API health check: `/api/health`.

Do not enable public OAuth or accept real attendee data until the HTTPS domain and certificate are working.

## Auto Scaling

| Setting | Initial value |
|---|---:|
| Minimum | 2 |
| Desired | 2 |
| Maximum | 3 |
| Placement | Two AZs |
| Policy | Target tracking |
| Metric | Average CPU utilization |
| Target | 50% |
| Health checks | EC2 and ELB |
| Initial grace/warm-up | 180 seconds |

The target value and warm-up are initial design values. Tune them after observing real app startup and controlled load tests.

## Gateway endpoints

Use S3 and DynamoDB gateway VPC endpoints associated with both subnet route tables. AWS documents that gateway endpoints have no additional charge. They remove the need for NAT for traffic to those two services, but do not provide general internet egress. The EC2 instances still need outbound HTTPS for Google OAuth, Systems Manager, CloudWatch and required administration endpoints. The initial low-cost design permits outbound TCP 443; tighter destination controls would require additional endpoint/network design and must be costed before adoption.

## CloudWatch

Collect:

- EC2 `CPUUtilization` and `CPUCreditBalance`.
- ALB `HealthyHostCount`, `UnHealthyHostCount`, `RequestCount`, `TargetResponseTime` and target 5xx count.
- Structured web and API logs with request IDs and error categories.
- Do not log credentials, raw ticket tokens, cookies, OAuth tokens or signed URLs.

Initial alarms:

| Alarm | Condition |
|---|---|
| High CPU | Average CPU above 70% for 5 minutes |
| Unhealthy target | At least one unhealthy target for two consecutive periods |

Use one-minute EC2 detailed monitoring during scaling tests if needed; include its cost in the estimate.

## Infrastructure event and recovery

Required demonstration:
1. Verify two healthy instances in separate AZs.
2. Terminate one test instance.
3. Capture target health and ASG activity.
4. Verify the remaining target continues to serve requests.
5. Verify ASG launches a replacement.
6. Verify a previously issued ticket remains valid because state is in DynamoDB, not on the terminated instance.

Separately generate controlled CPU load to demonstrate scale-out to three and later scale-in to two.

## Cost-conscious trade-off

The design places EC2 in public subnets to avoid a NAT Gateway and its recurring cost. Public IPv4 addresses are used for outbound access, but Security Groups block direct inbound application traffic. The ALB is the only inbound path to ports 3000 and 4000. There is no SSH ingress; use SSM Session Manager.

This is a coursework cost trade-off, not a generic recommendation for every production environment.
