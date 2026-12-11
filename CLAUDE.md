# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Claude Code specifics

AGENTS.md above is the single source of project rules. Do not restate or reinterpret them here.

- Read `README.md` and `docs/README.md` (task-to-document map) before editing a subsystem; load the detailed document for that subsystem, not all of them.
- Use the `evently-project` skill (`.claude/skills/evently-project/`) for planning, implementing, testing or reviewing Evently work.
- For UI work, use the `arc` and `panelui-web` skills if installed, and still verify component APIs against the official docs in `docs/references.md`.
- Work autonomously through `docs/delivery/implementation-plan.md`; do not stop after writing a plan or after the first milestone. Ask only for a real blocker or for approval of an irreversible or cloud-mutating action.
- Do not use sub-agents unless the user explicitly asks.
- After any documentation change run `python scripts/verify-docs.py`.
- Never run `terraform apply` or `terraform destroy`, or delete S3/DynamoDB data, without explicit approval after showing the exact plan, account, Region and cost.
- Completion report: work done, commands and tests run with results, failures, evidence captured, remaining blockers. Never claim a test, deployment, scaling or failover result that was not actually run and captured. Keep `docs/delivery/testing-and-evidence.md` current.
