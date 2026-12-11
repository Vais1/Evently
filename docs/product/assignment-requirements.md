# CSC3074 assignment requirements and rubric

Condensed record of the lecturer's brief, *Cloud Computing CSC3074 Final Group Project: Scalable Application Architecture*. The original PDF is not stored in this repository (it is course material); this file carries everything the project needs from it. **If this summary ever differs from the lecturer's current brief, the lecturer's brief controls.** Record the discrepancy in [../delivery/open-decisions.md](../delivery/open-decisions.md).

## Assessment structure

| Item | Value |
|---|---|
| Weight | 50% of the subject grade |
| Group component | 30% (assessed as a group) |
| Individual component | 20% (assessed individually) |
| Duration | 6 weeks, Weeks 10–16 |
| Team size | 2–3 students (this team: 2) |
| Deadline | End of Week 16 |
| Learning outcome | CLO3 (C5, PLO3): create an application using a cloud VM, cloud storage and/or cloud database |

Goals: design and architect a cloud-native application with industry practice; deploy it on cloud infrastructure; integrate compute, storage and database; apply security, monitoring and backup; optimise for performance, scalability and cost; collaborate effectively; document architectural decisions and implementation.

## Mandatory technical components

### 3.1 Core services

| Requirement | Brief's wording, in short | Evently design response | Evidence to collect |
|---|---|---|---|
| Cloud VM | At least one VM for hosting/processing; properly sized, with networking and security groups | Two EC2 `t3a.small` | Instance details, launch template, health |
| Object storage | S3/Blob for files, media or backups, with access control and app integration | S3 for banners, exports, backups, releases | Upload/read/export tests, object details |
| Cloud database | Relational **or** NoSQL, with designed schema and secure connection | DynamoDB `EventlyData` | Read/write tests from EC2 using its role |

### 3.2 Scalability and resilience

| Requirement | Evently design response | Evidence to collect |
|---|---|---|
| Load balancing (ELB or equivalent across multiple instances) | Application Load Balancer | Listener rules, target groups, healthy targets |
| Auto Scaling on a defined metric (e.g. CPU) | EC2 Auto Scaling Group, CPU target tracking | Scaling policy and activity history |
| Availability: at least two separate AZs | Instances and ALB across two AZs | Subnet and AZ configuration |

### 3.3 Security and monitoring

| Requirement | Evently design response | Evidence to collect |
|---|---|---|
| IAM roles/policies for service-to-service access | EC2 instance profile, scoped permissions | Role and policy review |
| Security groups/firewalls restrict ports and sources | ALB-SG / EC2-SG | Inbound/outbound rule evidence |
| Cloud monitoring with basic alarms (e.g. high CPU) | CloudWatch metrics, logs, alarms | CPU, target health, logs, alarm state |

### 3.4 Testing and operational evaluation

- **Explicitly trigger and document at least one cloud infrastructure event.** Evently: terminate a test instance and show replacement; run a CPU scale test.
- **Document functional connectivity validation**: error-free data pipelines flowing securely among the cloud VM, the object-storage API and the cloud database. Evently: EC2-originated integration results and logs.

PaaS cannot replace the required IaaS VM (it may be *additional*). Extra services (CDN, caching, serverless) can earn bonus consideration; Evently deliberately keeps the service set small. Infrastructure as Code is listed as a bonus for 3-person teams; Evently uses Terraform.

## Submission deliverables

| Deliverable | Due | Notes |
|---|---|---|
| Architecture & Design Document (group) | Week 11 | Baseline captured in [../architecture/design-document.md](../architecture/design-document.md) |
| Technical report (group) | Week 16 | Sections below |
| Presentation slides (group) | Week 16 | Submit before the presentation session |
| Live in-person presentation and demo (group) | Week 16 | Functionality, architecture, scaling and recovery from failure. Script: [demo-script.md](demo-script.md) |
| Individual Technical Implementation and Personal Reflection Report | Week 16 | File name `StudentID_FinalProject_Report.pdf` |
| Individual contribution statement | Within the report | Each member's tasks, code contributions and technical role (e.g. "Deployed Auto Scaling", "Designed Database Schema"); basis of the individual grade |

### Technical report sections (group)

1. **Architecture design**: detailed diagrams and justification for all chosen services, regions and instance types.
2. **Implementation and evaluation steps**: step-by-step deployment guide with logs, test cases or monitoring screenshots verifying integration, data persistence and dynamic failover.
3. **Security and monitoring**: IAM, security groups, encryption; monitoring and Auto Scaling configuration and logic.
4. **Challenges and solutions**.
5. **Code documentation**: all code and documentation original or properly attributed; **AI use must be disclosed** ([ai-use-disclosure.md](ai-use-disclosure.md)).

### Application access details (in the report)

Application URL · admin/test credentials · cloud console access (read-only IAM user) · Git repository link.

## Budget

- Recommended: US$0–10 using free tiers. **Maximum US$20.** Document all costs in the report.
- Evently's planning estimate: **US$9.20** ([../infrastructure/cost-and-operations.md](../infrastructure/cost-and-operations.md)).
- Do not assume free-tier eligibility or promotional credits.

## Suggested roles (from the brief)

**Two-person team**

| Role | Primary responsibilities | Shared |
|---|---|---|
| Cloud Architect & Security Lead | Overall architecture; VPC, subnets, networking; security groups, IAM roles and policies; WAF/security hardening; monitoring and alerts | Application development, testing and debugging |
| Application Developer & Data Lead | Application code and logic; database setup; storage integration; backup policies; performance testing and optimisation | Application development, testing and debugging |

**Three-person team** (for reference): Cloud Infrastructure Engineer (VMs, VPC, load balancing, auto scaling, network security, IaC bonus); Application Developer (frontend/backend, storage integration, authentication, API, error handling); Security & Operations Engineer (security architecture, IAM/RBAC, monitoring/logging/alerts, backup policies, database security, cost monitoring).

All members should understand the whole system and contribute to documentation and testing. This team's actual split: [team-plan.md](team-plan.md).

## Assessment rubric

### Group component (30%)

| Component | Weight | Excellent (80–100%) | Good (60–80%) | Satisfactory (40–60%) | Needs improvement (<40%) |
|---|---:|---|---|---|---|
| Architecture document | 8% | Comprehensive, professional diagrams; excellent justifications; realistic budget | Clear diagrams; good justifications; reasonable budget | Basic diagrams; adequate justifications; budget present | Incomplete diagrams; weak justifications; no budget |
| Application functionality | 15% | All features work flawlessly; all mandatory layers configured and **proven resilient under simulated failover/load testing with evaluation data documented** | Most features work; VM, storage and DB integrated, but dynamic scaling/ELB shows minor config errors or delays under load | Basic features work; missing one major component (e.g. no Auto Scaling or no object storage config) | Many features broken; poor integration; missing multiple mandatory layers (e.g. no DB connectivity, no scaling) |
| Group presentation | 7% | Highly professional; excellent demo; deep technical knowledge | Clear and organised; good demo; solid understanding | Adequate; demo works; basic understanding | Disorganised; demo issues; weak understanding |

### Individual component (20%)

| Component | Weight | Excellent (80–100%) | Good (60–80%) | Satisfactory (40–60%) | Needs improvement (<40%) |
|---|---:|---|---|---|---|
| Personal contribution | 5% | Distinct, quantifiable technical contributions verified by Git commits; proactive initiative, e.g. independently designing/refactoring a core infrastructure layer or troubleshooting a bottleneck | Clear, documented contributions to assigned tasks with solid Git history; collaborated to integrate | Contributions described with baseline Git commits; met basic tasks but relied heavily on teammates for integration | Unclear or undocumented; minimal/absent Git history; failed assigned tasks |
| Deep dive on one technical area | 5% | Exceptional depth and understanding | Good technical detail and understanding | Adequate detail and understanding | Lacks detail; low/basic understanding |
| Individual reflection | 10% | Highly critical and analytical; explains how specific cloud limitations (latency, cost, quotas) shaped design choices; offers viable alternatives | Descriptive and accurate; highlights personal challenges, practical lessons and how problems were resolved | Basic; superficial overview of tasks and generic challenges | Minimal; mostly a project summary with no critical self-assessment or demonstrated growth |

## FAQ rulings from the brief

| Question | Answer |
|---|---|
| Services beyond the mandatory ones? | Yes; can earn bonus consideration. |
| Unequal contributions? | Peer evaluations and individual Git commits are reviewed; grades may be adjusted. |
| Change team members? | Only in exceptional circumstances with lecturer approval before Week 6. |
| Idea needs services not covered in class? | Meet the lecturer; all mandatory components are still required. |
| Spend? | Aim for US$0–10 using free tiers; maximum US$20; document all costs. |
| PaaS (e.g. Heroku) instead of VMs? | No. IaaS VMs are required to demonstrate CLO3; PaaS may only be additional. |
| Own project idea? | Allowed, subject to lecturer approval by end of Week 9. Evently is a booking/reservation variant; confirm approval. |

## Academic integrity

**Permitted:** team collaboration on group components; online resources, documentation and tutorials; lecturer consultation; AI tools for code suggestions **if disclosed**.
**Not permitted:** copying code from other teams; submitting work done primarily by others; plagiarising documentation or reports; sharing complete solutions with other teams.

All code and documentation must be original or properly attributed. On submission every member certifies the work is their own, external resources are attributed, individual components reflect personal contributions and the assessment requirements were read. Never fabricate tests, deployments, logs, billing records or individual contributions.
