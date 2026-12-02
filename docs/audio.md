# Audio — style guide and pipeline (v1, 2026-11-29 — PROPOSED)

Companion to `brand-kit/voice-and-audio-guide.md` (ElevenLabs prompts and voice casting). This file is the authority for **how audio sounds, how it is processed, and how it is wired in**. Sound list: `audio-src/registry.csv`.

## 1. Sonic identity
- Warm, acoustic, organic: wood, stone, cloth, leather, fire, iron. Earnest danger, comic beats, never grimdark.
- **One accent per moment** (same rule as the visuals): a muted bed plus one distinctive sound. Never three layers fighting.
- Gold Box spirit, not Gold Box fidelity: no PC-speaker bleeps. Sparse, readable, slightly "storybook".
- **Nothing modern:** no synth swooshes, glassy "premium UI" pings, sub-bass booms or trailer hits. UI = wood, parchment, leather, brass.

## 2. Buses and mix
**Player sliders (decided 2026-11-29): three — Master · Music & ambience · Effects & voice**, plus mute. The six buses stay separate internally for mixing.

| Bus | Content | Default vol | Notes |
|---|---|---|---|
| master | everything | 0.8 | Player slider |
| music | score + stingers | 0.6 | On the "Music & ambience" slider; ducks −6 dB under voice, −3 dB under stingers |
| ambience | day/night beds, room tone | 0.5 | On the "Music & ambience" slider |
| sfx | combat, spells, world, foley | 0.8 | On the "Effects & voice" slider |
| ui | buttons, popups, coins | 0.5 | On the "Effects & voice" slider; own bus for mixing |
| voice | barks, narrator, NPC lines | 0.9 | On the "Effects & voice" slider; ducks music |

Priority when voices run out (max ~12 simultaneous): voice > stinger > combat hit > spell > UI > ambience one-shots.

## 3. Loudness and file spec (non-negotiable — `npm test` should check it)
- **Delivery format:** MP3, 48 kHz. SFX/UI/voice **mono** 112 kbps; music/ambience **stereo** 160 kbps. One format, works on every browser incl. iOS Safari.
- **True peak ≤ −1.0 dBTP** on every file (MP3 encoding overshoots; raw ElevenLabs files hit +1.3).
- Integrated loudness targets (after trim):
  - Music −20 LUFS · stingers −18 · ambience −26 LUFS · voice −19 LUFS
  - Combat/spell SFX −16 LUFS (short-term) · world foley −20 · UI −24 (UI must sit *under* everything)
- **Trim:** ≤ 5 ms silence at the head (latency kills feel), tail faded to silence over 20–50 ms, no padding. ElevenLabs pads to 1/2/3 s blocks — always trim.
- **Length caps:** UI ≤ 0.4 s · hits ≤ 0.8 s · spells ≤ 2.5 s · stingers ≤ 6 s · barks ≤ 2 s.
- **Loops:** music and ambience loop with an engine-side crossfade (1.5 s overlap), so MP3 encoder padding never causes a gap and ElevenLabs tracks need no sample-exact loop points.
- **Shuffled beds (Toby, 2026-12-01):** a looping cue with several files (e.g. `amb-inn`, 4 × ~30 s takes) plays its takes back-to-back in random order, crossfading 2 s between them, never the same take twice in a row. Nothing is stitched offline; the order never repeats exactly, so the loop is not noticeable.

## 4. Naming and IDs
- `<bus>-<category>-<subject>[-<variant>]_<nn>.mp3`, lower-case kebab-case, e.g. `sfx-hit-blade-flesh_01.mp3`, `mus-town-day.mp3`, `vo-odo-greet_02.mp3`.
- The **cue id** is everything before `_<nn>`; `_01…_05` are random variations of the same cue. IDs never renamed (same rule as art).
- Game code and content reference **cue ids**, never files.

## 5. Variation (avoid machine-gunning)
- Repeated cues (footsteps, hits, clicks, coins) need **3–5 variations**, plus ±3% pitch and ±1.5 dB volume jitter, and "no immediate repeat".
- Per-cue cooldown (e.g. footsteps 120 ms, UI hover 60 ms) so fast clicking never stacks.
- Variation randomness uses a separate **presentation RNG**, never the game `Rng` — audio must not change `?seed=N` replays.

## 6. Music design
- **No ostinatos (Toby, 2026-12-01):** background tracks avoid short repeating melodic figures, arpeggios and plucked patterns — they fatigue fast. Prompt with sustained lines and an evolving melody; add "no ostinato, no arpeggios" to every music prompt. One take per track (≈900 credits each).
- **States, not tracks:** title · party creation · town (day/night) · inn · shop/temple (share "interior") · shrine · wilderness (day/night) · dungeon (cave / keep / undercroft) · camp · combat (normal / tough) · stingers: encounter, victory, defeat, level-up, quest done.
- **Day/night:** driven by `isNight()` in `rules/time.ts`. Switch only on a *state change or track end*, never mid-phrase; crossfade 4 s. Ambience carries most of the day/night difference (birds and bustle by day, crickets, owls, wind by night) — night music is the same mood, sparser.
- **Silence is a feature:** exploration music plays, then 45–120 s of ambience only, then the next track. Prevents fatigue on 20-minute dungeon crawls. Combat and stingers never rest.
- **Transitions:** explore → encounter = stinger over a 0.5 s duck; encounter → combat = hard cut on the downbeat of the combat track; combat → postCombat = victory/defeat stinger, then resume the previous state's music from a fresh track (not mid-loop).
- Combat intensity: "tough" track when the encounter difficulty is high or a boss is present (`difficulty` already exists on encounters).
- **Implemented (DND-34, 2026-12-01):** `src/audio/music.ts` (pure: situation → cue id), `src/content/audio.json` (`cues` + `aliases`: a state's cue id plays another cue's track until it has its own; locations.json `music` sets the cue for a dungeon or special place), `src/audio/director.ts` (`MusicPlayer`: Web Audio gain, 4 s crossfade on change, 1.5 s loop crossfade, cue re-asked at each track end so day/night switches there, unlock on first click/key, suspended while the tab is hidden). `main.ts show()` calls `music.update()`. Prefs: Sound on, Master, Music & ambience. To give a state its own track: process it as that cue id, add it under `cues`, delete its alias. Not yet: the 45–120 s rests (need ambience first), stingers, ducking.
- **Effects and ambience (DND-33, 2026-12-01):** wired — doors (wood on entering a building, iron on dungeon doors, locked rattle, unlock click the first time), chest, weapon hits by damage type (bludgeoning borrows slash), spell casts by family, popup open, shop coins, level-up stinger (ducks music −6 dB), inn bed (day / quiet at night) while its panel is open, keep bed in the Old Keep and cellars. Not yet: ui-click, misses/swings, monster voices, footsteps, victory/encounter stingers (no files yet).
- **Dialog music — PLANNED, not implemented (Toby, 2026-12-01):** a dialog may carry its own music. Design: optional `music: "<cue id>"` on a quests.json dialog (node-level override like `picture`, `null` = keep the current music); `talkDialog` asks the player to switch while it is open and returns to the scene's music when it closes (4 s crossfade both ways). Needs: the field + validation in `content/quests.ts`, a `MusicPlayer` override stack (push/pop), and the tracks (e.g. `mus-dialog-troll`, `mus-dialog-odo`).

## 7. SFX families (data-driven, not per item)
- **Weapons:** by damage type from `gear.json` (`slashing` / `piercing` / `bludgeoning`) × result (`swing`, `hit-flesh`, `hit-armor`, `miss`, `crit`). 17 weapons → 3 families.
- **Spells:** by family (fire, frost, lightning/thunder, radiant, necrotic, acid/poison, force, healing, buff/ward, teleport) × phase (`cast`, `travel` optional, `impact`). A spell gets `"sound": "<family>"` in `spells.json`; override only for showpieces (fireball, magic missile).
- **Monsters:** by voice family (rodent, spider, bat, canine, humanoid, goblinoid, skeleton, zombie/ghoul, troll, ogre, insectoid, reptile) × (`aggro`, `attack`, `hurt`, `death`). Optional `"voice": "<family>"` in `monsters.json`.
- **Footsteps:** by floor material (stone, wood, dirt/grass, water/mud) — the 3D view already knows the floor tile.

## 8. Voice-over policy
- **Barks first, full VO later (if ever).** Full VO freezes dialogue text: every quest edit becomes a re-generation and re-review. That fights "fast playtest iteration".
- Phase 1: party combat barks (per voice type, not per character), NPC greet/farewell grunts and one-liners, narrator for the opening only.
- Phase 2 (only when a quest's text is final): full lines for key NPCs, one clip per dialog node, keyed by node id.
- Dialogue text stays on screen always; VO is optional and skippable (click advances and stops the clip).
- Pronunciations: `brand-kit/elevenlabs/pronunciation.pls`.

## 9. Pipeline
1. **Raw drop** (git-ignored staging): `assets/sound-effects/`, `assets/sound-music/`, `assets/sounds-voice/`. **Raw naming (Toby, 2026-12-01):** `<cue-id>_r<nn>.mp3` (raw take nn, e.g. `mon-canine-hurt_r02.mp3`) — distinct from processed `<cue-id>_<nn>.mp3`. Batch 1 files keep their original names (already in `raw_file`). Exact duplicates go to `_duplicates/`; renames are logged in `_rename-log-<date>.csv`.
   - **Requests (Toby, 2026-12-01):** audio writes a request list (`assets/audio-requests.xlsx`, git-ignored project tracking) (cue id · prompt · target raw filename) and Toby generates and saves each take under that filename; audio then curates, registers and processes.
2. **Register:** one row per cue in `audio-src/registry.csv` (id, source, licence, prompt, status). Prompts kept in `audio-src/prompts/`.
3. **Process** (`tools/audio-process.mjs`, DND-105): trim → mono/stereo → gain to the category target → limit → encode MP3 → verify ≤ −1 dBTP → `public/assets/audio/<bus>/<id>_<nn>.mp3`; fills the registry `files` column and sets `status` to processed. Originals stay in staging.
   - Needs ffmpeg on PATH (Windows: `winget install Gyan.FFmpeg`).
   - `node tools/audio-process.mjs --all` (new rows) · `<cue-id> …` (just these) · `--force` (overwrite in place) · `--dry` · `--check` (re-measure processed files).
   - Several variations: list raw files in `raw_file` separated by `;` → `_01`, `_02`, …
   - Warnings (not errors): over the length cap, or more than 1.5 LU under target because the raw is very peaky — listen, then trim or regenerate.
4. **Manifest:** `src/content/audio.json` (cue → files, bus, volume, loop, cooldown, jitter); validated at load, `tests/audioLibrary.test.ts` checks every row/file/cue matches (mirror of DND-95).
5. **Wire:** cues fire from engine events/Commands through one `AudioDirector` (`src/audio/`), never from rules code.

## 10. Architecture (fits CLAUDE.md rules)
- `src/engine/` and `src/rules/` stay silent. They already emit results (hits, misses, spells, deaths, mode changes); the director maps those to cues.
- `src/audio/director.ts` wraps Phaser's global `game.sound` (Web Audio) so music survives scene changes; HTML overlays call the same director for UI sounds.
- Audio unlock on first click/tap (browser autoplay rule); the title screen needs one click anyway.
- Preferences (`ui/prefs.ts`): three sliders (master, music & ambience, effects & voice) + mute; "mute when tab hidden" on by default.

## 11. Licensing
- ElevenLabs: Toby is on a **paid plan** (confirmed 2026-11-29). Paid plans carry a commercial licence for SFX and voice, and content generated while subscribed stays licensed after a downgrade. Registry licence value: `ElevenLabs paid (commercial)`.
- **Music (checked 2026-11-29, DND-112):** plan is **Starter**. Eleven Music terms allow all commercial use on Starter *except* film, TV, radio and "Studio Games"; a Studio Game is a commercialised game that is not an Indie Game. A personal/indie project is outside that exclusion. If the game ever stops being indie, the terms give 60 days to move to a plan that covers Studio Games.
- **Budget (Starter):** 40,000 credits/month. One SFX generation = 200 credits for 4 variations; music ≈ 900 credits per minute, so music is the expensive item — keep tracks 1–2 min and let the crossfade loop do the rest.
- Keep each generation's prompt in `audio-src/prompts/` as provenance.
- Third-party packs: same rule as art — commit only used files, credit in `NOTICE.md`.

## 12. Raw batch 1 review (2026-11-29, 19 files)
- Loudness spread −9 to −32 LUFS (23 LU); 5 files clip above 0 dBTP → normalisation step is mandatory.
- All padded to 1.0/2.0/3.0 s → trim.
- **Off-style:** the `UIAlert "ultra-clean premium"`, `UIClick "clean modern UI button"` and `"pop used for icon"` files contradict §1 — usable as temporary placeholders only. Regenerate UI with the wood/parchment/brass prompts.
- Usable on style: fire ignition, fireball, chain lightning, necrotic, snow/frost, shimmer reveal, paper swipe, money/coin.
