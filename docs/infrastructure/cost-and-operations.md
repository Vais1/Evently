# Cost model and operating controls

## Assignment limit

- Target: US$0–10.
- Absolute maximum: US$20.
- Current estimate in the architecture baseline: **US$9.20**.
- No Free Tier, promotional credit or account-specific discount is assumed.
- Taxes, domain registration and unexpected usage are excluded.

## Estimate assumptions

- Region: `us-east-1`.
- Linux On-Demand `t3a.small` planning rate: US$0.0188 per instance-hour.
- Two EC2 instances and one ALB run for 60 active hours across the project window.
- One third EC2 instance runs for two additional hours during the scale-out test.
- EC2 compute: 122 instance-hours.
- ALB: 60 hours, assumed average 0.5 LCU.
- Public IPv4: 242 address-hours.
- Two 8 GiB gp3 root volumes during the 60 active hours.
- S3 average 2 GiB; DynamoDB average 1 GiB for the 42-day project window.
- Approx. 100,000 read units and 50,000 write units.
- CloudWatch includes two alarms, detailed metrics and a small log-ingestion allowance.
- Internet data-transfer allowance: 5 GiB.
- No tax/domain charge included.

## Line-item estimate

| Resource | Calculation basis | Estimated USD |
|---|---|---:|
| EC2 compute | 122 instance-hours × US$0.0188 | 2.29 |
| Application Load Balancer | 60 hours × US$0.0225 | 1.35 |
| ALB capacity units | 60 hours × 0.5 LCU × US$0.008 | 0.24 |
| Public IPv4 addresses | 242 address-hours × US$0.005 | 1.21 |
| EBS root volumes | 2 × 8 GiB × US$0.08/GiB-month × 60/730 hours | 0.11 |
| DynamoDB storage | 1 GiB × US$0.25 × 42/30 days | 0.35 |
| S3 storage | 2 GiB × US$0.023 × 42/30 days | 0.07 |
| Data service requests | 100,000 read units, 50,000 write units and S3 request allowance | 0.10 |
| CloudWatch allowance | 2 alarms (US$0.28) + 14 detailed metrics (US$0.59) + 0.2 GiB logs (US$0.10) + US$0.53 allowance | 1.50 |
| Internet data transfer | 5 GiB × US$0.09/GiB | 0.45 |
| **Subtotal** | Before contingency | **7.67** |
| 20% contingency | 20% × US$7.67 | 1.53 |
| **Estimated total** | Scheduled deployment estimate | **9.20** |
This is a planning estimate, not a guaranteed AWS bill. It depends on the actual active hours, ALB addresses/LCUs, detailed monitoring, data transfer, logs, storage and Region rates.

## Time budget behind the 60 hours

About 40 hours for integration and scaling tests and 20 hours for rehearsal, marking and demonstration. Confirm the lecturer's access window before teardown. Use an existing controlled hostname to avoid domain cost.

## Cost controls

1. Develop and test locally first. Use DynamoDB Local where practical.
2. Schedule AWS integration windows and record actual active hours.
3. Set AWS Budget alerts at US$10 and US$15.
4. Treat US$20 as a stop-work ceiling.
5. Inspect billing and Cost Explorer after each deployment window.
6. Monitor ALB public IPv4 usage, LCU usage, EBS volumes/snapshots and T3a CPU credits.
7. After the approved test window, remove temporary ALB/ASG/EC2 resources while retaining required S3 and DynamoDB data.
8. Verify no orphaned public IPs, EBS volumes, snapshots or log groups remain.

Stopping an EC2 process is not a full cost shutdown. ALB, public IPv4, EBS and other provisioned services can continue to accrue charges.

## Pricing verification

Before provisioning, enter the exact Region, instance hours, ALB usage, public IPv4 count, EBS capacity, DynamoDB usage, S3 storage, logs and transfer into AWS Pricing Calculator. Recalculate after the first real deployment and replace the estimate with actual bill data in the final report.
