# Architecture diagram index

The repository contains ten architecture diagrams as PNGs and editable Mermaid source files.

| # | Diagram | PNG | Mermaid source |
|---:|---|---|---|
| 1 | Evently system context | `diagrams/png/01-system-context.png` | `diagrams/source/01-system-context.mmd` |
| 2 | Application architecture and ALB routing | `diagrams/png/02-application-architecture.png` | `diagrams/source/02-application-architecture.mmd` |
| 3 | AWS deployment topology | `diagrams/png/03-aws-deployment.png` | `diagrams/source/03-aws-deployment.mmd` |
| 4 | Network and service security boundaries | `diagrams/png/04-network-security.png` | `diagrams/source/04-network-security.mmd` |
| 5 | DynamoDB data model and GSIs | `diagrams/png/05-dynamodb-data-model.png` | `diagrams/source/05-dynamodb-data-model.mmd` |
| 6 | Attendee registration transaction | `diagrams/png/06-registration-sequence.png` | `diagrams/source/06-registration-sequence.mmd` |
| 7 | QR check-in transaction | `diagrams/png/07-checkin-sequence.png` | `diagrams/source/07-checkin-sequence.mmd` |
| 8 | Main application screens | `diagrams/png/08-interface-structure.png` | `diagrams/source/08-interface-structure.mmd` |
| 9 | Auto Scaling and instance recovery | `diagrams/png/09-scaling-recovery.png` | `diagrams/source/09-scaling-recovery.mmd` |
| 10 | Terraform provisioning and deployment | `diagrams/png/10-terraform-workflow.png` | `diagrams/source/10-terraform-workflow.mmd` |

## Notes

- Diagram 7 is updated to show the ticket state change and `checkedInCount` increment in one atomic DynamoDB transaction.
- Diagram 8 is an illustrative screen structure. Its dashboard figures are placeholders, not actual project data.
- Diagram 5 shows the primary key and query/index shape. See `docs/architecture/data-model.md` for the complete current attribute list, including `checkedInCount`.
- PNGs are convenient visual references. Mermaid files are editable sources and may be rendered by any Mermaid-compatible viewer.
