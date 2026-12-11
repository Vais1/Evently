# Changelog

## 2026-12-12 — AWS tooling and Learner Lab

- Enabled the official AWS `aws-core` plugin at project scope (`.claude/settings.json`); its MCP server runs credential-less.
- Added `docs/infrastructure/learner-lab.md`, decisions LL-1 to LL-4, and AGENTS.md sections 13–14.

## 2026-12-12 — Reorganised for coding agents

- Moved the flat 30-file kit into `docs/` (product, architecture, infrastructure, ui, delivery, prompts) with a task-to-document index.
- Converted the architecture baseline (DOCX/PDF) to `docs/architecture/design-document.md` and condensed the assignment brief into `docs/product/assignment-requirements.md`; removed `references/` (PDF/DOCX).
- Made `AGENTS.md` canonical; `CLAUDE.md` now imports it with `@AGENTS.md`.
- Removed duplicates and stale files: `AGENT.md`, `MANIFEST.json`, `SOURCES.md`, `diagrams/diagram-index.jpg`.
- Rewrote the `evently-project` skill (both copies) as a routing table plus invariants with reasons.
- Added Base32 ticket-token encoding, access-pattern table, encryption notes and region trade-off that existed only in the original architecture document.
- Replaced `scripts/verify-package.py` with `scripts/verify-docs.py` (links, stale references, skill sync).

## 2026-12-10 — Initial Evently project kit

- Rebuilt specifically for Evently (removed CloudDocs/PostgreSQL/Drizzle instructions); added architecture, contracts, security, UI, Terraform, cost, plan and testing documents; ten diagrams with Mermaid sources; the Diagram 7 atomic check-in update.
