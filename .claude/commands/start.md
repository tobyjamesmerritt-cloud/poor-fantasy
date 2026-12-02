---
description: Open a Programming session for a DND ticket: read the handoff and ticket, sync with GitHub, report what is in the tree.
argument-hint: DND-nn
allowed-tools: Bash(git status:*), Bash(git fetch:*), Bash(git log:*), Bash(git rev-list:*), Bash(git diff:*)
---

Start a Programming session for: $ARGUMENTS

Do these in order, then report. Change nothing in this command.

1. Read `docs/handoffs/programming.md` (state, open items, rules). Read only the section of `docs/claude-reference.md` the ticket touches.
2. Ticket: read `DND-nn` through the Atlassian connector (summary, description, latest comments, linked handoffs). If the connector is not available, ask Toby to paste the ticket text. If no key was given, stop and ask.
3. Sync check: `git fetch origin`, then
   - ahead = `git rev-list --count origin/main..HEAD`, behind = `git rev-list --count HEAD..origin/main`
   - list the commits on each side (`git log --oneline`).
   - If behind > 0: say so and recommend `git rebase origin/main` before starting. Do not run it without Toby's go-ahead.
4. Working tree: `git status --short`. Group the entries:
   - this ticket's files (none yet, normally)
   - other departments' work in progress (`audio-src/`, `docs/audio.md`, `public/assets/audio/`, new files in `assets/`)
   - unexplained files: list them and ask.
5. Report in at most 10 bullets: the ticket goal in one line, the plan (files likely to change, tests to add, whether `npm run sim` is needed), sync state, tree state, and any question that blocks the start. Then wait for Toby's go-ahead.
