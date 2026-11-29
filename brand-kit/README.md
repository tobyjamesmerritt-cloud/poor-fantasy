# Poor Fantasy — Brand Kit

Single source of truth for the game's look and sound, packaged for AI tools (Canva, ElevenLabs, and any generator with a "Brand kit → Brand files" upload).

| File | Feed it to | Purpose |
|---|---|---|
| `visual-style-guide.md` | Canva Brand Kit (brand voice / guidelines), image tools' "brand files" | Rules for every picture |
| `palette/hex-codes.txt` | Canva Brand Kit → Colours | Base colours in 5 groups + accents |
| `palette/palette-swatches.png`, `palette.json` | Brand-file uploads; scripts | Same palette, visual / machine form |
| `reference-images/` | Style references (Canva image reference, brand files) | Approved 200×200 pictures; `01_…odo_happy` is THE style anchor |
| `voice-and-audio-guide.md` | ElevenLabs Voice Design, Sound Effects, Music | Narrator, NPC voices, SFX and music style |
| `elevenlabs/pronunciation.pls` | ElevenLabs Studio → Pronunciation dictionary | Correct names (Ilse, Odo, Millbrook…) |

## How to load it
- **Canva:** Brand Kit → add colours from `hex-codes.txt` (two palettes: Base, Accents) → upload `reference-images/` to the kit's photos → paste the "Style in one paragraph" from `visual-style-guide.md` into Brand voice. Fonts: none locked yet (see guide).
- **ElevenLabs:** it has no brand-kit import. Use the per-character Voice Design prompts and the SFX/music prompt prefixes in `voice-and-audio-guide.md`; upload `pronunciation.pls` in Studio.
- **Generators with "Create brand kit → Brand files"** (Higgsfield-style): zip this folder or upload the style guide + palette PNG + 3–5 reference images. Do NOT use the "Website" option — the GitHub Pages site shows placeholder tiles, not the chosen style.

## Rules that override any tool's suggestions
- Original look only. Never reference, name or upload art from the 1988 SSI game or any commercial game.
- Odo (`odo_happy`) is the only style reference for new characters; an approved picture of the same character for variants.
- Sources: pictures generated in Canva AI (Canva AI Product Terms: commercial use allowed, not exclusive). No Canva library elements inside game pictures.

Status: v2, 2026-11-29. Palette v2: base colours sampled from `assets/pictures-scenes/millbrook.png` (ElevenLabs image; used for its palette only, not its rendering style), accents from the approved pictures. Not the (still open) 64-colour sprite palette.
