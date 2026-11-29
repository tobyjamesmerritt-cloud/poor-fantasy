# Poor Fantasy — Visual Style Guide (v2, 2026-11-29)

## Style in one paragraph (paste into brand-voice / style fields)
Warm, slightly worn medieval fantasy village rendered as detailed modern pixel art: semi-realistic proportions with expressive faces, visible pixel texture, clean dark brown-black outlines, no anti-aliased blur. Muted earthy palette (browns, leather, linen, stone, grey-teal); environments add warm sunset light, red clay roofs, olive foliage and slate blue — see palette v2. Exactly ONE vivid accent per image. Soft light from the upper left; shadows shift cool (violet/slate), highlights shift warm (parchment/gold) — never grey. Portraits sit on a plain grey-teal backdrop. Period-correct, lived-in clothing and props. Friendly, hopeful, a little weathered — "between Zelda and Stardew Valley", not grimdark, not glossy.

## Must
- **Format:** square 1:1, 200×200 delivered (generate larger, keep 1:1). Pictures only; sprites/tiles follow the separate pixel spec.
- **Accent rule:** one accent item per image, the only saturated colour (e.g. brass spigot, lamp flame, crimson seal, emerald kerchief, cobalt bottle, dawn light, troll's yellow eyes).
- **Light:** upper-left key light; natural daylight unless darkness is the story point (dark scenes lose detail at game size).
- **Age and period:** state age visibly (grey hair, lines); period-correct, slightly worn fabrics (linen, wool, leather).
- **Backgrounds:** portraits = plain grey-teal `#82948D`; portrait-scenes and scenes = painted interiors, softly lit and slightly muted behind the subject.
- **Framings:** head and upper chest · waist-up · full body · portrait-scene (waist-up at a workstation with workplace behind) · small figure in a scene.
- **Creatures:** echo classic fantasy archetypes (SRD monsters only) in the same warm style; may be comic or threatening; troll = olive-green, black straw hair, yellow eyes.

## Must not
- No text, logos, frames, borders, watermarks or UI in pictures.
- No widescreen; no photo-realism, 3D render gloss, airbrush gradients or painterly blur.
- No pure black, no harsh EGA colours, no neon, no more than one vivid accent.
- No copying the reference character's features (Odo's beard, apron, spigot) onto new characters.
- No modern clothing, uniforms or zips.
- No pixelated downscale (128/176 grid) and no palette reduction unless requested.

## Prompt template (Canva generate-image, with `odo_happy` as image reference)
```
Use the reference image ONLY for art style: same pixel-art rendering, texture, line weight, shading, warm earthy palette, lighting from upper left, [FRAMING] framing, and the same plain grey-teal background. Do NOT copy the reference character's face, beard, apron or spigot — this is a different person.
Subject: [NAME / ROLE of a medieval fantasy village], [SPECIES] [GENDER] [AGE, visibly shown], [FACE], [HAIR], [EYES]. [CLOTHING, period-correct, slightly worn], [PROP OR ACTION]. Accent: [ONE ACCENT ITEM] — the only vivid colour. Mood: [MOOD].
Square 1:1, pixel art, no text, no frame.
```
Variants of an approved character: use that character's picture as the reference and change only the expression/state.

## Typography (proposed, not decided)
- Headings: a pixel display face (e.g. **Pixelify Sans** or **Silkscreen**, both SIL OFL — free for commercial use). Body/UI: the game currently uses system monospace.
- Decide before any title screen or marketing image; Canva Pro can upload OFL fonts to the Brand Kit.

## Naming
- Game: **Poor Fantasy** (never the original game's name). Starting town: **Millbrook**.
- Files: `<id>_<state>.png`, e.g. `odo_happy.png`, `innkeeper_grateful.png`.
