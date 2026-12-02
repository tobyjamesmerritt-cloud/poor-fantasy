---
description: Build, test, commit to main and push for a DND ticket. Re-tests after any rebase.
argument-hint: DND-nn short description
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git fetch:*), Bash(git rebase:*), Bash(git rev-list:*), Bash(git rev-parse:*), Bash(git push origin main), Bash(npm run build), Bash(npm test), Bash(npm run sim)
---

Commit and push the current changes for: $ARGUMENTS

Current state:
- Branch: !`git branch --show-current`
- Status: !`git status --short`

Workflow (CLAUDE.md): commit on `main` with a DND key after `npm run build && npm test` pass, then push. Pushing deploys to GitHub Pages. Follow the steps in order and stop at the first failure.

1. Ticket key. Take `DND-nn` from the arguments. If absent, stop and ask.
2. Scope. List the changes (`git status --short`, `git diff --stat`). Commit only files that belong to this ticket. Leave other departments' work in progress (`audio-src/`, `docs/audio.md`, `public/assets/audio/`, `assets/`) unstaged unless the ticket names it. If it is unclear whether a file belongs, ask.
3. Never stage:
   - `.claude/settings.local.json` (holds an API token)
   - `local/`, `assets/`, `art-originals/` (licensed or raw art)
   - `.env*`, `*.lnk`, `*.url`, `*.zip`, `temp/`
   - any file whose diff contains a token, key, secret or `Bearer` header
   If any of these appear in the intended changes, stop and report.
4. Ticket checks (CLAUDE.md rules), only where they apply:
   - `src/engine/state.ts` shape changed: `SAVE_VERSION` bumped and a `MIGRATIONS` step added.
   - Monsters, encounters or combat rules changed: run `npm run sim` and report the bot win rate.
   - New rule: pure function in `src/rules/` with tests on a scripted or seeded `Rng`.
   - New art or audio file: registered (`art-src/registry.csv`, `audio-src/registry.csv`).
   - A system's conventions changed: update its section in `docs/claude-reference.md`.
5. Build and test: `npm run build && npm test`. Any failure stops the run, including one that existed before this ticket. Report it; do not commit over it.
6. Stage explicit paths only: `git add -- <path>`. Never `git add .`, `-A` or `-u`. Show `git diff --cached --stat`.
7. Commit on `main`. Message: `DND-nn: <concise summary>`, in the style of `git log --oneline -5`. No branch, no pull request.
8. Sync before pushing:
   - Note the hashes of your unpushed commits: `git rev-list origin/main..HEAD` (after `git fetch origin`).
   - If `git rev-list HEAD..origin/main` is not empty, GitHub has commits you lack: `git rebase origin/main`. Uncommitted work from other departments stays put (`--autostash` if needed).
   - After a rebase, check that every noted commit's subject is still in `git log origin/main..HEAD`. If one is missing, stop and report it (recover from `git reflog` only with Toby's go-ahead).
   - After a rebase, run `npm run build && npm test` again. Failure stops the run.
9. Push: `git push origin main` (fast-forward only; never `--force`). If git cannot authenticate, report "committed, push failed: no GitHub credentials" and stop; never look for or ask for tokens.
10. Report:
    - commit hash and message, files committed
    - files deliberately left uncommitted, and why
    - whether a rebase happened and that all commits survived
    - `npm run sim` result, if run
    - hash now on `origin/main`

Note: files use CRLF (`.gitattributes`); keep line endings when editing.
