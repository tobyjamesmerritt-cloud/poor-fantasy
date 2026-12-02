---
description: Process an Art or Audio delivery: copy into public/assets, register, wire in, test, commit, push and reply on the ticket.
argument-hint: DND-nn (the handoff ticket)
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(node tools/audio-process.mjs:*), Bash(npm run build), Bash(npm test), Bash(npm run sim)
---

Process the department delivery in: $ARGUMENTS

Rules: Art and Audio deliver raw files to the git-ignored `assets/` folder and describe them in the ticket. Programming is the only department that edits `src/`, registries and `public/`. Follow the steps and stop at the first problem.

1. Read the handoff: ticket `DND-nn` through the Atlassian connector (description and latest comments), or the text Toby pastes. List every file it names, its purpose, its source and its licence.
2. Check before touching anything:
   - Each named file exists in `assets/`. List missing ones and stop.
   - Each has a source and a licence. "Unknown" or "to be confirmed" = test only: offer `local/sprites/<id>.png` (art, DND-79) and do not commit it.
   - Licences that forbid redistribution: commit only the frames used, repacked into our own sheet, credited in `NOTICE.md`.
   - Nothing from the SSI games or talonius repos.
3. Art (`docs/claude-reference.md` Art section, `docs/art-pipeline.md`):
   - Copy to `public/assets/<type>/<area>/<id>.png` (lowercase kebab-case; ids never renamed). Sizes: portraits 512x512 opaque, sprites/icons 16/32/64 transparent, first-person textures 128x128. Report a size mismatch rather than silently resizing.
   - Add the `assets.json` entry (`images`, `sprites` frame or `pictures`) and one row per id in `art-src/registry.csv`.
4. Audio (`docs/audio.md` §4, §9):
   - Raw takes are in `assets/sound-effects/`, `assets/sound-music/` or `assets/sounds-voice/`. The registry row's `raw_file` names them.
   - Run `node tools/audio-process.mjs <cue-id> ...` (or `--all` for every new row). It writes `public/assets/audio/<bus>/<cue-id>_<nn>.mp3` and fills the registry.
   - Add each cue to `src/content/audio.json` (files, bus, volume, loop, cooldown, jitter) and wire it where it fires (`src/audio/cues.ts`, `music.ts`). Rules code stays silent.
5. `npm run build && npm test` (the art and audio library tests check registry, manifest and files match). Run `npm run sim` only if gameplay changed.
6. Commit and push with `/ship DND-nn` (it re-tests after any rebase).
7. Reply on the ticket: what was registered and wired (ids, files), what was rejected and why, and how to hear or see it in the game. Toby approves Jira changes the first time; after that, a reply comment is expected.
