@AGENTS.md

# Claude Code notes

- In this project Claude Opus 5.5 is the **Reviewer and fixer** (see "Model roles" in `AGENTS.md`): review the Builder's diff,
  run the checks, fix problems yourself in `fix: review ...` commits, do not start new features.
- The rules above apply to Claude Code too. When this file and `AGENTS.md` differ, `AGENTS.md` wins.
- Claude Code reads `CLAUDE.md`, Codex reads `AGENTS.md`: keep project rules in `AGENTS.md` only, so the two never drift apart.
