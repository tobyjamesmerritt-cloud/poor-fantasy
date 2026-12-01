/**
 * Which sound cue a game event plays (docs/audio.md §7). Pure: no DOM, no
 * Phaser — tested in tests/sound.test.ts. Families, not one sound per item:
 * weapons by damage type, spells by family (an `sound` field on a spell in
 * spells.json overrides it).
 */
import type { SpellDef } from '../rules/spells';

/** A weapon hit by damage type. Bludgeoning has no sound of its own yet (alias in audio.json). */
export function hitCue(damageType: string | undefined): string {
  if (damageType === 'piercing') return 'sfx-hit-pierce';
  if (damageType === 'bludgeoning') return 'sfx-hit-blunt';
  return 'sfx-hit-slash';
}

const BY_TYPE: Record<string, string> = {
  fire: 'spl-fire-cast',
  cold: 'spl-frost',
  lightning: 'spl-lightning',
  thunder: 'spl-lightning',
  radiant: 'spl-radiant',
  necrotic: 'spl-necrotic',
  poison: 'spl-poison',
  acid: 'spl-necrotic',
  force: 'spl-force',
  piercing: 'spl-mark', // Ice Knife / Ensnaring Strike: thorny, sharp
};

const BY_KIND: Record<string, string> = {
  heal: 'spl-heal',
  stabilize: 'spl-heal',
  'temp-hp': 'spl-heal',
  buff: 'spl-buff',
  ward: 'spl-buff',
  mark: 'spl-mark',
  teleport: 'spl-teleport',
};

/** Cast sound for a spell: its own `sound`, a showpiece override, else by damage type, else by kind. */
export function spellCue(id: string, spell: SpellDef | undefined): string | null {
  if (!spell) return null;
  const own = (spell as SpellDef & { sound?: string }).sound;
  if (own) return own;
  if (id === 'fireball') return 'spl-fireball';
  const e = spell.effect as { kind: string; type?: string };
  if (e.kind === 'mark') return 'spl-mark';
  return (e.type && BY_TYPE[e.type]) || BY_KIND[e.kind] || 'spl-buff';
}
