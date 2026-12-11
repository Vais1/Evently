# Evently Week 16 demonstration script

Use synthetic attendee data and a test event. Replace placeholders with real environment details only after deployment.

## 1. Public attendee flow

1. Open the public event list.
2. Open a published event and show date, venue, banner and remaining capacity.
3. Register a synthetic attendee using name and email.
4. Show the successful confirmation and unique QR ticket.
5. Attempt the same email again and show duplicate rejection.
6. If a test event is full, show the capacity rejection.

## 2. Organizer flow

1. Sign in with an allowlisted Google account.
2. Open the organizer dashboard.
3. Show event registration, checked-in and remaining-capacity totals.
4. Open the attendee list.
5. Scan the test ticket and show the successful check-in.
6. Scan the same ticket again and show the already-checked-in response.
7. Demonstrate manual ticket-code entry.
8. Generate a CSV export and show that it is stored in S3 and downloaded through an authorized short-lived URL.

## 3. AWS architecture

Show the actual deployed resources:
- Two EC2 instances in separate Availability Zones.
- Application Load Balancer listeners and both target groups.
- Auto Scaling Group configuration and scaling policy.
- DynamoDB `EventlyData` table and GSI1/GSI2.
- Private S3 bucket, Block Public Access and object prefixes.
- EC2 instance profile and Security Group rules.
- CloudWatch metrics, logs and alarms.

## 4. Resilience and scaling

1. Record the initial two healthy instances.
2. Generate controlled CPU load and show scale-out to three.
3. Stop load and show scale-in to two.
4. Terminate one test instance and show ASG replacement.
5. Show that the application remains available and existing ticket data remains intact.

## 5. Close

- Show actual AWS cost and compare it with the US$9.20 planning estimate.
- Show test/evidence records.
- State limitations honestly, including the stateless auth trade-off and logical backup scope.
- Do not claim any step succeeded unless the evidence was captured during the demonstration.
