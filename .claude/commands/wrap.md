---
description: Close a Programming session: update the handoff, commit it, summarise on the ticket.
argument-hint: DND-nn
allowed-tools: Bash(git status:*), Bash(git log:*), Bash(git fetch:*), Bash(git rev-list:*), Bash(git diff:*)
---

Wrap up the session for: $ARGUMENTS

1. Facts: `git fetch origin`, `git log --oneline -5`, ahead/behind counts against `origin/main`, `git status --short`.
2. Update `docs/handoffs/programming.md`:
   - State: `origin/main` hash, commits made this session (hash + subject), test count, anything left unpushed and why.
   - Open items: tick off what this ticket finished, add anything new it found. Keep each item one line; delete finished ones rather than striking them through.
   - Keep the file under about 80 lines.
3. Commit and push the handoff with `/ship DND-nn` (handoff only, or together with the ticket's last change if it is not yet committed).
4. Comment on the ticket (Atlassian connector): what changed, how to try it in the game, what is left. If the work is complete, ask Toby whether to move the ticket to Done; do not move it without his go-ahead.
5. Report to Toby in at most 6 bullets, ending with the suggested next ticket from the open items.
