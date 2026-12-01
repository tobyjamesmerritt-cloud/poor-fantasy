/**
 * Which music cue a game situation calls for (docs/audio.md §6, DND-34).
 * Pure: no DOM, no Phaser — tested in tests/music.test.ts. Cue ids are the
 * registry ids (audio-src/registry.csv); content/audio.json says which track
 * each one plays (aliases until it has its own).
 */
export interface MusicSituation {
  scene: 'title' | 'party' | 'world' | 'location' | 'camp' | 'combat';
  night: boolean; // rules/time.ts isNight
  place?: 'town' | 'cave' | 'ruins' | 'interior'; // location style (world-map kind or locations.json style)
  locationMusic?: string; // locations.json `music`: the cue for a dungeon / special place
  tough?: boolean; // combat: high difficulty or a boss
}

/** Dungeons without a `music` field in locations.json. */
export const DEFAULT_DUNGEON_MUSIC = 'mus-dungeon-cave';

/** Every cue id musicCue can return without a locations.json `music` field (tests check each resolves). */
export const MUSIC_CUES = [
  'mus-title', 'mus-party', 'mus-town-day', 'mus-town-night', 'mus-wild-day', 'mus-wild-night',
  'mus-interior', 'mus-camp', 'mus-combat', 'mus-combat-tough', DEFAULT_DUNGEON_MUSIC,
] as const;

export function musicCue(s: MusicSituation): string {
  switch (s.scene) {
    case 'title':
      return 'mus-title';
    case 'party':
      return 'mus-party';
    case 'camp':
      return 'mus-camp';
    case 'combat':
      return s.tough ? 'mus-combat-tough' : 'mus-combat';
    case 'world':
      return s.night ? 'mus-wild-night' : 'mus-wild-day';
    case 'location':
      if (s.locationMusic) return s.locationMusic;
      if (s.place === 'interior') return 'mus-interior';
      if (s.place === 'town') return s.night ? 'mus-town-night' : 'mus-town-day';
      return DEFAULT_DUNGEON_MUSIC;
  }
}
