# Evently documentation index

Rules for agents are in [`../AGENTS.md`](../AGENTS.md). This index routes you to the document a task needs; read only those.

## By task

| If you are… | Read |
|---|---|
| New to the project | [product/brief.md](product/brief.md) → [architecture/stack.md](architecture/stack.md) → [architecture/overview.md](architecture/overview.md) |
| Implementing registration or check-in | [architecture/data-model.md](architecture/data-model.md), [architecture/api-contracts.md](architecture/api-contracts.md) |
| Implementing organizer sign-in or authorization | [architecture/authentication.md](architecture/authentication.md), [architecture/security.md](architecture/security.md) |
| Implementing banners, exports or backups | [architecture/object-storage.md](architecture/object-storage.md) |
| Building screens | [ui/design-system.md](ui/design-system.md), [ui/screens.md](ui/screens.md), [ui/component-map.md](ui/component-map.md) |
| Scaffolding the workspace | [architecture/repository-structure.md](architecture/repository-structure.md), [delivery/implementation-plan.md](delivery/implementation-plan.md) |
| Writing Terraform or reasoning about AWS | [architecture/aws.md](architecture/aws.md), [infrastructure/terraform.md](infrastructure/terraform.md), [architecture/security.md](architecture/security.md) |
| Deploying in the AWS Academy Learner Lab | [infrastructure/learner-lab.md](infrastructure/learner-lab.md), [delivery/open-decisions.md](delivery/open-decisions.md) |
| Checking cost or teardown | [infrastructure/cost-and-operations.md](infrastructure/cost-and-operations.md) |
| Writing tests or collecting evidence | [delivery/testing-and-evidence.md](delivery/testing-and-evidence.md) |
| Preparing the report, demo or disclosure | [product/assignment-requirements.md](product/assignment-requirements.md), [product/demo-script.md](product/demo-script.md), [product/ai-use-disclosure.md](product/ai-use-disclosure.md), [product/team-plan.md](product/team-plan.md) |
| Looking up a library or AWS API | [references.md](references.md) |
| Handing off to a fresh agent session | [prompts/start-here.md](prompts/start-here.md), [prompts/review-and-ship.md](prompts/review-and-ship.md) |

## Layout

```text
docs/
  product/         brief, assignment requirements + rubric, team plan, demo script, AI-use disclosure
  architecture/    design-document (agreed baseline), overview, stack, aws, data-model,
                   api-contracts, authentication, object-storage, security,
                   repository-structure, diagrams
  infrastructure/  terraform, cost-and-operations, learner-lab
  ui/              design-system, screens, component-map
  delivery/        implementation-plan, testing-and-evidence, open-decisions
  prompts/         start-here, review-and-ship
  references.md    official documentation links
diagrams/          png/ (rendered) and source/ (editable Mermaid)
```

## Provenance and precedence

- `product/assignment-requirements.md` is the condensed lecturer brief and rubric; the lecturer's current brief wins if they differ.
- `architecture/design-document.md` is the rubric-reviewed architecture baseline (originally a DOCX/PDF, converted to Markdown). It wins over the detailed files if they differ.
- Official vendor documentation controls current package and AWS behaviour; verify against installed versions.
- Superseded, do not use: the earlier 41-page Evently draft and the earlier CloudDocs kits.
- Conflicts and unresolved inputs are tracked in [delivery/open-decisions.md](delivery/open-decisions.md).

## Conventions

- Every document is plain Markdown with repo-relative links; diagrams are PNG with Mermaid sources.
- Planned values (cost, scaling targets, timings) are labelled as design values. Measured results appear only in `delivery/testing-and-evidence.md`, with evidence.
