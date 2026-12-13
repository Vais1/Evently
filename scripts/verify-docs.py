#!/usr/bin/env python3
"""Documentation integrity check. Exit 1 on any failure."""
import json
import os
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
errors = []

required = [
    "README.md", "AGENTS.md", "CLAUDE.md", "CHANGELOG.md", "docs/README.md", "docs/references.md",
    "docs/product/brief.md", "docs/product/assignment-requirements.md", "docs/product/team-plan.md",
    "docs/product/demo-script.md", "docs/product/ai-use-disclosure.md",
    "docs/architecture/design-document.md", "docs/architecture/overview.md", "docs/architecture/stack.md",
    "docs/architecture/aws.md", "docs/architecture/data-model.md", "docs/architecture/api-contracts.md",
    "docs/architecture/authentication.md", "docs/architecture/object-storage.md", "docs/architecture/security.md",
    "docs/architecture/repository-structure.md", "docs/architecture/diagrams.md",
    "docs/infrastructure/terraform.md", "docs/infrastructure/cost-and-operations.md", "docs/infrastructure/learner-lab.md",
    "docs/ui/design-system.md", "docs/ui/screens.md", "docs/ui/component-map.md",
    "docs/delivery/implementation-plan.md", "docs/delivery/testing-and-evidence.md", "docs/delivery/open-decisions.md",
    "docs/prompts/start-here.md", "docs/prompts/review-and-ship.md",
    ".claude/skills/evently-project/SKILL.md", ".agents/skills/evently-project/SKILL.md",
]
errors += [f"missing file: {p}" for p in required if not (root / p).is_file()]

# diagrams: 10 PNG + 10 Mermaid, matching stems
pngs = {p.stem for p in (root / "diagrams/png").glob("*.png")}
mmds = {p.stem for p in (root / "diagrams/source").glob("*.mmd")}
if len(pngs) != 10 or pngs != mmds:
    errors.append(f"diagrams: expected 10 matching png/mmd pairs, got png={len(pngs)} mmd={len(mmds)}")

# Check every project-owned skill, including UI metadata and supporting files.
for name in ("evently-project", "evently-learner-lab", "evently-aws-infrastructure"):
    copies = []
    for agent in (".claude", ".agents"):
        directory = root / agent / "skills" / name
        files = {p.relative_to(directory): p.read_bytes() for p in directory.rglob("*") if p.is_file()}
        copies.append(files)
        if not files.get(Path("SKILL.md"), b"").startswith(f"---\nname: {name}\ndescription:".encode()):
            errors.append(f"{agent}/skills/{name}: missing or malformed SKILL.md")
    if copies[0] != copies[1]:
        errors.append(f"skill copies differ: {name}")

# CLAUDE.md must import AGENTS.md
if (root / "CLAUDE.md").is_file() and "@AGENTS.md" not in (root / "CLAUDE.md").read_text(encoding="utf-8"):
    errors.append("CLAUDE.md does not import @AGENTS.md")

# AGENTS.md must stay under Codex's default 32 KiB project-doc budget
if (root / "AGENTS.md").is_file() and (root / "AGENTS.md").stat().st_size > 32768:
    errors.append("AGENTS.md exceeds 32 KiB (Codex truncates)")

# links, images and backticked repo paths in every markdown file
stale = re.compile(r"`(?:references/|PROMPTS/)|\b(?:PROJECT-BRIEF|ASSIGNMENT-REQUIREMENTS|IMPLEMENTATION-PLAN|"
                   r"TESTING-AND-EVIDENCE|OPEN-DECISIONS|AWS-ARCHITECTURE|DATA-MODEL|API-CONTRACTS|"
                   r"UI-DESIGN-SYSTEM|UI-ARCHITECTURE|REPOSITORY-STRUCTURE|COMPONENT-MAP|COST-AND-OPERATIONS)\.md")
link = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)\)")
tick = re.compile(r"`((?:docs|diagrams|scripts|\.claude|\.agents)/[A-Za-z0-9_./-]+\.[a-z]+)`")
# Prune pnpm dependency trees before walking their symlinked packages.
catalogue = json.loads((root / "scripts/aws/skills.json").read_text(encoding="utf-8"))
md_files = []
for directory, dirs, files in os.walk(root):
    dirs[:] = [d for d in dirs if d not in {".git", "node_modules"}]
    # The AWS CLI installs upstream manuals with paths relative to their own bundles.
    if Path(directory) in (root / ".claude/skills", root / ".agents/skills"):
        dirs[:] = [d for d in dirs if d not in catalogue]
    for name in files:
        path = Path(directory) / name
        if path.suffix.lower() == ".md":
            md_files.append(path)
        elif path.suffix.lower() in {".pdf", ".docx", ".doc"}:
            errors.append(f"forbidden file: {path.relative_to(root)}")

for md in md_files:
    text = md.read_text(encoding="utf-8")
    rel = md.relative_to(root)
    for target in link.findall(text):
        if re.match(r"(https?:|mailto:|#)", target):
            continue
        if not (md.parent / target.split("#")[0]).exists():
            errors.append(f"{rel}: broken link {target}")
    for target in ([] if rel.name == "CHANGELOG.md" else tick.findall(text)):
        if not (root / target).exists():
            errors.append(f"{rel}: backticked path does not exist {target}")
    if rel.as_posix() not in ("scripts/verify-docs.py", "CHANGELOG.md") and stale.search(text):
        m = stale.search(text)
        errors.append(f"{rel}: stale reference {m.group(0)!r}")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"PASS: {len(md_files)} markdown files, links, skill sync, diagrams verified.")
