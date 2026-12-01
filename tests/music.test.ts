import { describe, expect, it } from 'vitest';
import { DEFAULT_DUNGEON_MUSIC, MUSIC_CUES, musicCue } from '../src/audio/music';
import { resolveCue } from '../src/content/audioManifest';
import { locationContent } from '../src/content/encounters';

describe('music (DND-34)', () => {
  it('picks a cue from the game situation', () => {
    expect(musicCue({ scene: 'world', night: false })).toBe('mus-wild-day');
    expect(musicCue({ scene: 'world', night: true })).toBe('mus-wild-night');
    expect(musicCue({ scene: 'location', night: true, place: 'town' })).toBe('mus-town-night');
    expect(musicCue({ scene: 'location', night: false, place: 'town' })).toBe('mus-town-day');
    expect(musicCue({ scene: 'location', night: false, place: 'interior' })).toBe('mus-interior');
    expect(musicCue({ scene: 'location', night: true, place: 'ruins' })).toBe(DEFAULT_DUNGEON_MUSIC);
    expect(musicCue({ scene: 'location', night: false, place: 'cave', locationMusic: 'mus-dungeon-keep' })).toBe('mus-dungeon-keep');
    expect(musicCue({ scene: 'camp', night: false })).toBe('mus-camp');
    expect(musicCue({ scene: 'combat', night: false })).toBe('mus-combat');
    expect(musicCue({ scene: 'combat', night: false, tough: true })).toBe('mus-combat-tough');
    expect(musicCue({ scene: 'party', night: false })).toBe('mus-party');
  });

  it('every cue the game can ask for resolves to a real track', () => {
    for (const id of MUSIC_CUES) expect(resolveCue(id), id).not.toBeNull();
  });

  it('every locations.json `music` resolves to a real track', () => {
    for (const [loc, c] of Object.entries(locationContent)) if (c.music) expect(resolveCue(c.music), `${loc}: ${c.music}`).not.toBeNull();
  });

  it('dungeon and combat share a track, so a fight from a dungeon does not restart the music', () => {
    expect(resolveCue('mus-dungeon-keep')).toBe(resolveCue('mus-combat'));
  });

  it('day and night differ; unknown ids resolve to nothing', () => {
    expect(resolveCue('mus-town-day')).not.toBe(resolveCue('mus-town-night'));
    expect(resolveCue('mus-nope')).toBeNull();
    expect(resolveCue(null)).toBeNull();
  });
});
