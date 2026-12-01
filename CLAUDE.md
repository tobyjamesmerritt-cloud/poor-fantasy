# Poor Fantasy — instructions for Claude

A personal, nostalgic party-based fantasy RPG in the style of the late-1980s "Gold Box" games, built on the current D&D rules (SRD 5.2). Personal project; optimise for **fast playtest iteration**.

## Stack (decided — do not change without asking)
- **Phaser 4** (pinned exact version) for map, combat and dungeon rendering. WebGL renderer (`Phaser.AUTO`); Canvas renderer is deprecated in v4.
- **TypeScript** (strict), **Vite** (dev server + build), **Vitest** (tests).
- **HTML/CSS overlays** for menus, character sheets, shops, the message log. Do not build text-heavy UI in Phaser.
- Content as **JSON** in `src/content/`. Maps will be authored in **Tiled** (JSON export).

## Architecture rules (enforced by `tests/architecture.test.ts`)
1. `src/engine/` and `src/rules/` are pure TypeScript: **no Phaser, no DOM, no imports from `game/` or `ui/`**. All rules logic lives here and is unit-tested.
2. `src/game/` (Phaser scenes) only renders state and forwards Commands. No rules logic in scenes.
3. **All randomness goes through `Rng`** (`src/engine/rng.ts`). Never call `Math.random()` in game logic. `?seed=N` in the URL replays a run exactly.
4. **Input is Commands, not keys** (`src/engine/commands.ts`). Key codes appear only in `src/game/input/keyboard.ts`. Every action must be reachable by touch.
5. Game state (`src/engine/state.ts`) is plain JSON-serializable data. Bump `SAVE_VERSION` when its shape changes.
6. Mode changes must be allowed by `TRANSITIONS` in `src/engine/modes.ts`.

## The seven modes (each becomes a Phaser scene)
party (roster/creation) · explore (first-person dungeon + overhead wilderness) · encounter (fight/parley/flee/wait/advance) · combat (tactical grid) · postCombat (XP/loot) · camp (short/long rest, spells, save) · town (shop/temple/training/inn).

## UI principles (Toby, 2026-11-20; epic DND-89)
- **Economy of popups.** A popup exists only when the player must decide something or needs information they can't get otherwise. Cut clicks wherever possible: no confirm for reversible actions, Esc / Back also closes a popup, but place panels (buildings, danger spots) keep a visible Leave / Back away choice (Toby, 2026-11-21), flavour text and the first choices share one frame, steps with a single option are skipped or merged. Record the click count of the common path in the ticket; it must not rise.
- **No scrolling.** Content fits the frame. Long content is split into steps or in-frame sections ("Continue"), never a scrollbar. This pulls against the previous rule (fewer clicks = more per frame), so state both numbers when designing a screen.
- **One popup frame, never stacked.** Every popup uses the shared frame (`src/ui/popupFrame.ts`): larger, centered, portrait left / text and numbered choices right; the 3D view, map and log stay visible and the log is never covered. Opening something from a popup swaps the content in the same frame (Back returns); never open a second popup on top. The frame's look is a swappable theme piece (CSS variables + `data-frame`), so a different border can be added later. Current colours stay; layout only, no mechanics changes (no THAC0).
- **Portrait box:** always square (the frame's left column, 30% wide, min 150 px) and fed one picture: local/committed picture → placeholder `TEST_PORTRAIT` (`ui/testPortrait.ts`) or sprite → initial. Under it sits `asideProvider`'s party strip (`partyStrip` in hud.ts), or the view's own `aside`. Frame height = space between the header and the log (300–600 px): lists page (Pack 6, shop 7, journal 5), only a conversation's text may scroll.
- **Platform layouts:** desktop first; a separate mobile layout with platform detection is DND-88.

## Spirit over fidelity
A recreation in spirit, not a faithful port (Toby, 2026-11-22). Where the original was awkward or looked poor, fix it rather than copy it; do not reproduce quirks for their own sake. Layout, look and feel stay in the Gold Box spirit.

## Rules source
SRD 5.2 (2024 rules), CC-BY-4.0. Implement from the SRD, cite the section in code comments for non-obvious rules. Never copy code, text, maps, art or data from the original SSI games or from reverse-engineered sources (e.g. talonius/pool-of-radiance) — architecture reference only. Do not use the original game's name in the project.

## Phaser skills
Official Phaser 4 skills are in `.claude/skills/` (copied from the pinned `phaser` npm package). **Read `v3-to-v4-migration` before writing Phaser code** — avoid v3 idioms (pipelines, FX/masks → filters, tint changes).

## Workflow
- `npm run dev` — play at http://localhost:5173 (hot reload). `npm test` — rules tests. `npm run build` — typecheck + production build. `npm run sim` — balance simulator (bot win rate for the test encounter); rerun after changing monsters, encounters or combat rules.
- Before committing: `npm run build && npm test` must pass.
- Work items live in Jira project **DND** (tobyjamesmerritt.atlassian.net). Reference the key in commit messages, e.g. `DND-12: add opportunity attacks`.
- Keep changes small and playable. Prefer a rough playable feature over a polished unplayable one.

## Conventions
- New rule → pure function in `src/rules/` + tests with a scripted or seeded `Rng`.
- New content type → JSON file in `src/content/` + a TypeScript type; validate at load.
- Local-only art (DND-63): NPC / encounter pictures are Corax Digital Art images whose licence forbids redistribution — they live in the git-ignored `local/pictures/<id>.jpg` on Toby's PC only and are **never committed or deployed**. quests.json dialogs carry `picture` (node-level override, `null` = none); `ui/localPictures.ts` resolves ids with `import.meta.glob`, so the public build simply shows no picture.
- Audio: spec in `docs/audio.md`, sound list in `audio-src/registry.csv`, processing `tools/audio-process.mjs` (epic DND-104).
- **Audio department role** (Toby, 2026-12-01): when working as audio, Claude is the music department — it creates and curates music, voice and sound effects (generation, processing, registry, `docs/audio.md`, Jira DND-104). It **does not touch code** (anything in `src/`, `tests/`, `tools/`, config). Code changes — including `tools/audio-process.mjs` fixes and all audio engine/UI work — are written up as a handoff (project doc `audio-handoff-to-programming.md` or a Jira ticket) for the programming department.

## Detailed reference — read only the part you need
`docs/claude-reference.md` holds the detailed conventions per system (moved out of this file to keep every session small; content unchanged). **Before changing a system, read its section there.** Sections:
- Monsters
- Monster abilities
- Art files, assets.json and art registry (DND-95)
- Maps (Tiled world map, locations layer)
- Navigation commands
- Encounters
- How to add a monster / an encounter ("add an ogre encounter")
- Characters
- Locations
- Game clock
- Music
- Saving
- Persistent party
- Resting
- Economy
- Levelling
- Combat action economy
- Class features in combat
- Enemy AI v2
- Items in combat
- Debug console
- Player preferences
- Magic
- Quests
- Fight scaling
- Loot
- Items
- Pack
- Random encounters
- Wounded warning
- Party dialog
- Site panels and site interiors
- Chests and dungeon doors
- Party name
- Lower floors
- Rivers and bridges in the 3D view
