---
description: Build, test, commit to main and push for a DND ticket.
argument-hint: DND-nn short description
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git push), Bash(git push origin main), Bash(git fetch:*), Bash(git pull:*), Bash(git -c core.autocrlf=true status:*), Bash(git -c core.autocrlf=true diff:*), Bash(git -c core.autocrlf=true log:*), Bash(git -c core.autocrlf=true add:*), Bash(git -c core.autocrlf=true commit:*), Bash(npm run build), Bash(npm test), Bash(npm run sim)
---

Commit the current changes for: $ARGUMENTS

Current state:
- Branch: !`git branch --show-current`
- Status: !`git status --short`

Workflow (CLAUDE.md): commit on `main` with a DND key after `npm run build && npm test` pass. Push `main` after the commit; pushing deploys to GitHub Pages (about 40 s). Follow the steps in order and stop at the first failure.

1. Ticket key. Take `DND-nn` from the arguments. If absent, stop and ask.
2. Scope. List the changes (`git status --short`, `git diff --stat`). Commit only files that belong to this ticket. Leave everything else unstaged, including other departments' work in progress (`audio-src/`, `docs/audio.md`, `assets/`) unless the ticket names it. If it is unclear whether a file belongs, ask.
3. Never stage:
   - `.claude/settings.local.json` (holds an API token)
   - `local/`, `assets/`, `art-originals/` (licensed or raw art)
   - `.env*`, `*.lnk`, `*.url`, `*.zip`, `temp/`
   - any file whose diff contains a token, key, secret or `Bearer` header
   If any of these appear in the intended changes, stop and report.
4. Ticket checks (CLAUDE.md rules), only where they apply:
   - `src/engine/state.ts` shape changed: `SAVE_VERSION` bumped.
   - Monsters, encounters or combat rules changed: run `npm run sim` and report the bot win rate.
   - New rule: pure function in `src/rules/` with tests on a scripted or seeded `Rng`.
   - New art or audio file: registered (`art-src/registry.csv`, `audio-src/registry.csv`); `tests/artLibrary.test.ts` and `tests/audioLibrary.test.ts` enforce it.
   - A system's conventions changed: update its section in `docs/claude-reference.md`.
5. Build and test: `npm run build && npm test`.
   - If `node_modules` was installed on Windows and the shell is Linux (device bridge), do not run in the repo. `rsync` the tree to `$HOME/pf-test` (exclude `.git` and `node_modules`), run `npm ci` once, then build and test there.
   - Any failure stops the run, including a failure that existed before this ticket. Report it. Do not commit over it.
6. Stage explicit paths only: `git add -- <path>`. Never `git add .`, `-A` or `-u`. Show `git diff --cached --stat`.
7. Commit on the current branch (`main`). Message: `DND-nn: <concise summary>`, in the style of `git log --oneline -5`. Do not create a branch or a pull request.
8. Push: `git pull --rebase` if the push is rejected, then `git push origin main`. If git cannot authenticate (for example `could not read Username`), do not look for tokens or ask for one: report "committed, push failed: no GitHub credentials in this shell" and stop. Do not change Jira unless asked.
9. Report:
   - commit hash and message
   - files committed
   - files deliberately left uncommitted, and why
   - `npm run sim` result, if run
   - pushed (hash on origin/main) or the push failure reason

Notes:
- Files use CRLF. Edit by read-modify-write that keeps line endings, and use `git -c core.autocrlf=true`.
- If git fails on a `.lock` file, delete permission is missing: request it for the repo folder (`device_request_delete_permission`), then retry once.
