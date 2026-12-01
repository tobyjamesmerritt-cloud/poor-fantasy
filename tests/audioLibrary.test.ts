import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audioManifest, checkAudioManifest } from '../src/content/audioManifest';

/** audio-src/registry.csv: id is the first field and never quoted. */
const registry = new Map(
  readFileSync('audio-src/registry.csv', 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line) => [line.slice(0, line.indexOf(',')), line] as const),
);

describe('audio library (DND-34 / DND-106)', () => {
  it('the manifest is valid', () => {
    expect(checkAudioManifest(audioManifest)).toEqual([]);
  });

  it('every cue and alias has a registry row', () => {
    for (const id of [...Object.keys(audioManifest.cues), ...Object.keys(audioManifest.aliases)]) expect(registry.has(id), id).toBe(true);
  });

  it('every cue file exists', () => {
    for (const [id, c] of Object.entries(audioManifest.cues)) for (const f of c.files) expect(existsSync(`public/assets/audio/${f}`), `${id}: ${f}`).toBe(true);
  });

  it('every processed file under public/assets/audio is used by a cue (no orphans)', () => {
    const used = new Set(Object.values(audioManifest.cues).flatMap((c) => c.files));
    const all = ['music', 'ambience', 'sfx', 'ui', 'voice'].flatMap((d) =>
      existsSync(`public/assets/audio/${d}`) ? readdirSync(`public/assets/audio/${d}`).filter((f) => f.endsWith('.mp3')).map((f) => `${d}/${f}`) : [],
    );
    expect(all.filter((f) => !used.has(f))).toEqual([]);
  });

  it('a cue the registry lists as processed lists the same files', () => {
    for (const [id, c] of Object.entries(audioManifest.cues)) {
      const row = registry.get(id) ?? '';
      if (!row.includes(',processed,') && !row.includes(',in-game,')) continue;
      for (const f of c.files) expect(row, `${id}: ${f}`).toContain(f);
    }
  });
});
