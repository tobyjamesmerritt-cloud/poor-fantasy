/**
 * Music player (DND-34, docs/audio.md §6 and §10). Lives outside Phaser so music
 * survives scene changes. Web Audio gain nodes, not HTMLAudioElement.volume
 * (read-only on iOS Safari). Tracks stream from <audio> elements, so a 90 s
 * track never has to be decoded up front.
 *
 * - update(): asks the game which cue it wants now; the same cue keeps playing,
 *   another one crossfades in over FADE_S.
 * - Loops crossfade over LOOP_S before the track ends (no MP3 padding gap); the
 *   cue is asked for again at that point, so day/night switches at a track end,
 *   never mid-phrase.
 * - Silent until the first click/key (browser autoplay rule); suspended while the tab is hidden.
 * Variation picking uses Math.random on purpose: presentation only, never the game Rng.
 */
import { audioManifest, resolveCue, type Cue } from '../content/audioManifest';

const FADE_S = 4;
const LOOP_S = 1.5;

export interface MusicVolumes {
  master: number; // 0..1
  music: number; // 0..1
  muted: boolean;
}

interface Voice {
  cue: string;
  el: HTMLAudioElement;
  gain: GainNode;
  handedOff: boolean; // a loop/next track has already been started from this one
}

export class MusicPlayer {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private current?: Voice;
  private unlocked = false;

  constructor(
    private readonly baseUrl: string, // e.g. `${BASE_URL}assets/audio/`
    private volumes: MusicVolumes,
    private readonly wanted: () => string | null,
  ) {
    const unlock = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlocked = true;
      this.update();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  setVolumes(v: MusicVolumes): void {
    this.volumes = v;
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.05);
  }

  /** Re-check what should be playing (call on every scene change). */
  update(): void {
    if (!this.unlocked) return;
    const cue = resolveCue(this.wanted()); // aliases resolve first: day -> night-less states keep one track playing, no restart
    if (cue === (this.current?.cue ?? null)) return;
    this.switchTo(cue, FADE_S);
  }

  private level(): number {
    return this.volumes.muted ? 0 : this.volumes.master * this.volumes.music;
  }

  private ensureContext(): boolean {
    if (this.ctx) return true;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    this.ctx = new Ctor();
    this.bus = this.ctx.createGain();
    this.bus.gain.value = this.level();
    this.bus.connect(this.ctx.destination);
    return true;
  }

  private switchTo(cue: string | null, fade: number): void {
    const old = this.current;
    this.current = undefined;
    if (old) this.fadeOut(old, fade);
    const def: Cue | undefined = cue ? audioManifest.cues[cue] : undefined;
    if (!cue || !def || !this.ensureContext()) return;
    this.current = this.start(cue, def, fade);
  }

  private start(cue: string, def: Cue, fade: number): Voice {
    const ctx = this.ctx!;
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
    const file = def.files[Math.floor(Math.random() * def.files.length)];
    const el = new Audio(`${this.baseUrl}${file}`);
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + fade);
    ctx.createMediaElementSource(el).connect(gain);
    gain.connect(this.bus!);
    const voice: Voice = { cue, el, gain, handedOff: false };
    el.addEventListener('timeupdate', () => this.nearEnd(voice));
    el.addEventListener('ended', () => {
      if (this.current === voice) this.loopFrom(voice, 0.2); // timeupdate missed the window (very short file)
      el.removeAttribute('src');
    });
    el.addEventListener('error', () => {
      if (this.current === voice) this.current = undefined; // missing file: stay silent, never throw
    });
    void el.play().catch(() => undefined);
    return voice;
  }

  private nearEnd(v: Voice): void {
    if (v.handedOff || this.current !== v || !isFinite(v.el.duration)) return;
    if (v.el.duration - v.el.currentTime > LOOP_S) return;
    this.loopFrom(v, LOOP_S);
  }

  /** Track end: loop it, or move on if the game now wants something else (e.g. night fell). */
  private loopFrom(v: Voice, fade: number): void {
    v.handedOff = true;
    const def = audioManifest.cues[v.cue];
    const next = resolveCue(this.wanted());
    if (next === v.cue && !def?.loop) {
      this.current = undefined; // a one-shot finished
      return this.fadeOut(v, fade);
    }
    if (next !== v.cue) return this.switchTo(next, next === v.cue ? fade : FADE_S);
    this.current = this.start(v.cue, def, fade);
    this.fadeOut(v, fade);
  }

  private fadeOut(v: Voice, fade: number): void {
    const ctx = this.ctx!;
    v.handedOff = true;
    v.gain.gain.cancelScheduledValues(ctx.currentTime);
    v.gain.gain.setValueAtTime(v.gain.gain.value, ctx.currentTime);
    v.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    window.setTimeout(() => {
      v.el.pause();
      v.el.removeAttribute('src');
      v.gain.disconnect();
    }, fade * 1000 + 100);
  }
}
