/**
 * The one place scenes and HTML overlays send sounds to (docs/audio.md §10).
 * main.ts installs the real player; until then (and in tests) calls do nothing.
 * Keeps scenes free of any audio setup, and rules/ never imports this.
 */
export interface SoundSink {
  play(cue: string): void; // a one-shot (sfx, ui, voice, stinger)
  setPlaceAmbience(cue: string | null): void; // a building panel's bed (the inn), null when it closes
}

let sink: SoundSink | null = null;
const heard = new Set<string>();

export function setSoundSink(s: SoundSink): void {
  sink = s;
}

export function playSound(cue: string | null | undefined): void {
  if (cue) sink?.play(cue);
}

/** Play once per page load (e.g. a door's unlock click the first time it opens). */
export function playSoundOnce(key: string, cue: string): void {
  if (heard.has(key)) return;
  heard.add(key);
  playSound(cue);
}

export function setPlaceAmbience(cue: string | null): void {
  sink?.setPlaceAmbience(cue);
}
