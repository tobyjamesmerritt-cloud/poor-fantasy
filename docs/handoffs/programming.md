# Programming handoff — Poor Fantasy (as of 2026-12-02)

Start every Programming session here, after `CLAUDE.md`. Read only the relevant section of `docs/claude-reference.md`. Update this file at the end of each session (state, open items) and commit it with the ticket.

## Departments
- **Programming = Claude Code in this repo** (Toby's PC). Only department that edits `src/`, `tests/`, `tools/`, config, registries; commits and pushes.
- **Art and Audio = claude.ai chats** (Project "Pools of Radiance"). They deliver raw files to the git-ignored `assets/` folder and post a handoff as a Jira DND ticket or comment (file paths, purpose, source, licence). They never edit `src/` or commit.
- Programming processes, registers, wires in, tests, commits with the DND key, pushes, and replies on the same Jira ticket.
- Quick art look without a commit: a PNG at `local/sprites/<sprite id>.png` replaces that sprite on this PC only (DND-79). Delete it to switch back.

## Workflow
- `npm run build && npm test` before every commit; `npm run sim` after monster/encounter/combat changes.
- `/ship DND-nn` (`.claude/commands/ship.md`) = commit checklist: explicit paths only, never `git add -A`, never stage `assets/`, `local/`, `.claude/settings.local.json`, `*.zip`, `*.lnk`, `*.url`, `temp/`.
- Commit message `DND-nn: summary`. Then push `main`: pushing deploys to GitHub Pages ("Test and deploy" workflow runs the tests first, ~35 s).
- Files use CRLF (`.gitattributes`); keep line endings when editing.
- Uncommitted work from another department may be in the tree: leave it out of your commit unless the ticket covers it.

## State (2026-12-02, morning)
- `origin/main` = local `main` = `d9296e3` (DND-79 local sprite overrides, re-applied after a rebase), deployed. Nothing unpushed.
- `b0318a8` (another session, 2026-12-01 20:36): `/ship` now pushes. Run only one Programming session at a time.
- Recent: `4d9be66` DND-64 item icons · `a7ad8e4` DND-96 `tiny-interiors.png` (CC0, not used by any map yet) · `ad3bf87` .gitignore + `/ship`.
- Tests: 267/267.
- `local/sprites/ranger.png` = Art handoff 3 test figure (local only; licence unconfirmed).
- Uncommitted, written by the coordinator chat for the next ticket to review and commit: `docs/handoffs/programming.md` (this file), `.claude/commands/start.md`, `intake.md`, `wrap.md`, and a revised `ship.md` (re-test after rebase, check no commit was dropped).

## Session commands
- `/start DND-nn` → read handoff + ticket, sync check, report, wait for go-ahead.
- `/intake DND-nn` → process an Art or Audio delivery end to end.
- `/ship DND-nn` → build, test, commit, sync (re-test after rebase), push.
- `/wrap DND-nn` → update this file, commit it, comment on the ticket.

## Open items
1. **Audio batch 2 (uncommitted in the tree):** `audio-src/registry.csv`, `docs/audio.md`, `audio-src/prompts/batch-2-sfx.md`, ~45 new `mon-*` / `sfx-*` mp3s in `public/assets/audio/sfx/`, changed `sfx-hit-slash_01.mp3`. Need cues in `src/content/audio.json` + registry before committing (the audio-orphan test fails without them).
2. Item sheet provenance: extra item icons come from a 78-icon sheet (same artist as Pixel-Deck Tiny Dungeon Items). Pack name + URL "to be confirmed" in `NOTICE.md` and `art-src/registry.csv`. Full sheet: `assets/_packs/unsorted/items-16-sheet.png`.
3. `.claude/settings.local.json` holds a plain-text Pixellab API token (never committed; git-ignored). Rotate it if Pixellab is still used.
4. `night` and `combat` music were generated with Instrumental off: check for vocals.
5. DND-84 difficulty retune (sim bots win ~99–100%). Not started.
6. DND-88 mobile layout. Not started.
7. First interior map should wire `tiny-interiors.png` (DND-96).
8. Backup zip of the removed nested clone: `nested-copy-backup-2026-11-20.zip` in the repo root (git-ignored). Delete when no longer needed.

## Hard rules
- Public repo: no secrets; never commit `assets/`, `local/`, `.claude/settings.local.json`.
- No art, code or data from the SSI games or talonius repos; no original game name; rules from SRD 5.2 only.
- Commit with a DND key after build + test; ask Toby before changing the stack.
