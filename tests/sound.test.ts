import { describe, expect, it } from 'vitest';
import { hitCue, spellCue } from '../src/audio/cues';
import { resolveCue } from '../src/content/audioManifest';
import { spells } from '../src/content/characters';

describe('sound cues (DND-33)', () => {
  it('weapon hits by damage type all resolve to a sound', () => {
    for (const t of ['slashing', 'piercing', 'bludgeoning', undefined]) expect(resolveCue(hitCue(t)), String(t)).not.toBeNull();
    expect(hitCue('piercing')).toBe('sfx-hit-pierce');
  });

  it('every spell has a cast sound that resolves', () => {
    for (const [id, s] of Object.entries(spells)) expect(resolveCue(spellCue(id, s)), id).not.toBeNull();
  });

  it('families: fireball is its own; fire, cold, healing and teleport map to their family', () => {
    expect(spellCue('fireball', spells.fireball)).toBe('spl-fireball');
    expect(spellCue('fire-bolt', spells['fire-bolt'])).toBe('spl-fire-cast');
    expect(spellCue('ray-of-frost', spells['ray-of-frost'])).toBe('spl-frost');
    expect(spellCue('cure-wounds', spells['cure-wounds'])).toBe('spl-heal');
    expect(spellCue('misty-step', spells['misty-step'])).toBe('spl-teleport');
    expect(spellCue('nope', undefined)).toBeNull();
  });
});
