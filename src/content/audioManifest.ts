/** Loads and validates src/content/audio.json (cues + aliases). */
import data from './audio.json';

export type Bus = 'music' | 'ambience' | 'sfx' | 'ui' | 'voice';
export interface Cue {
  bus: Bus;
  loop: boolean;
  files: string[]; // relative to public/assets/audio/
  volume?: number; // 0..1, default 1 (files are already loudness-normalised)
  cooldownMs?: number; // one-shots: ignore repeats closer than this (default 60)
}
export interface AudioManifest {
  cues: Record<string, Cue>;
  aliases: Record<string, string>; // cue id without its own track -> the cue that plays for it
}

const BUSES = new Set<Bus>(['music', 'ambience', 'sfx', 'ui', 'voice']);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function checkAudioManifest(m: AudioManifest): string[] {
  const errors: string[] = [];
  for (const [id, c] of Object.entries(m.cues)) {
    if (!ID.test(id)) errors.push(`cue "${id}": id must be lower-case kebab-case`);
    if (!BUSES.has(c.bus)) errors.push(`cue "${id}": unknown bus "${c.bus}"`);
    if (!c.files?.length) errors.push(`cue "${id}": needs at least one file`);
    if (c.volume !== undefined && !(c.volume >= 0 && c.volume <= 1)) errors.push(`cue "${id}": volume must be 0..1`);
  }
  for (const [alias, target] of Object.entries(m.aliases)) {
    if (!ID.test(alias)) errors.push(`alias "${alias}": id must be lower-case kebab-case`);
    if (m.cues[alias]) errors.push(`alias "${alias}" is also a cue: delete the alias once the cue has its own track`);
    if (!m.cues[target]) errors.push(`alias "${alias}" points to "${target}", which is not a cue (aliases do not chain)`);
  }
  return errors;
}

const { _note, ...raw } = data as unknown as AudioManifest & { _note?: string };
void _note;
const problems = checkAudioManifest(raw);
if (problems.length) throw new Error(`audio.json:\n${problems.join('\n')}`);
export const audioManifest: AudioManifest = raw;

/** The cue that actually plays for an id (an alias resolves to its target); null if there is none. */
export function resolveCue(id: string | null | undefined): string | null {
  if (!id) return null;
  const real = audioManifest.aliases[id] ?? id;
  return audioManifest.cues[real] ? real : null;
}
