/**
 * Audio playback (DND-34 music, DND-33 effects; docs/audio.md §2, §5, §6, §10).
 * One Web Audio graph outside Phaser, so music survives scene changes and HTML
 * overlays can play UI sounds:
 *
 *   music layer ─┐            (streamed <audio>, crossfaded loops)
 *   ambience ────┤─ bus gains ─ master ─ speakers
 *   sfx / ui ────┘            (decoded buffers, one-shots)
 *
 * Player sliders: Master · Music & ambience · Effects & voice, plus Sound on.
 * - Loops (music, ambience): `wanted()` is asked on update() and at each track end;
 *   the same cue keeps playing, another one crossfades in. A cue with several files
 *   is a shuffled bed: its takes play back-to-back, never the same take twice running.
 * - One-shots: a random variation (no immediate repeat), ±3% pitch and ±1.5 dB jitter,
 *   a per-cue cooldown, at most MAX_VOICES at once. Stingers (music bus, no loop) duck the music.
 * - Silent until the first click/key (browser autoplay rule); suspended while the tab is hidden.
 * Randomness here is Math.random on purpose: presentation only, never the game Rng (?seed=N replays).
 */
import { audioManifest, resolveCue, type Bus, type Cue } from '../content/audioManifest';
import type { SoundSink } from './sound';

export interface Volumes {
  master: number; // 0..1
  music: number; // music & ambience
  effects: number; // sfx, ui, voice
  muted: boolean;
}

const MUSIC_FADE_S = 4;
const AMBIENCE_FADE_S = 2;
const MUSIC_LOOP_S = 1.5;
const AMBIENCE_LOOP_S = 2;
const MAX_VOICES = 12;
const COOLDOWN_MS = 60;
const PITCH_JITTER = 0.03;
const VOL_JITTER_DB = 1.5;
const STINGER_DUCK_DB = -6;

const pick = <T>(xs: readonly T[], not?: T): T => {
  const pool = xs.length > 1 && not !== undefined ? xs.filter((x) => x !== not) : xs;
  return pool[Math.floor(Math.random() * pool.length)];
};
const dbToGain = (db: number) => Math.pow(10, db / 20);

/** Context, buses and volumes. Created on the first user gesture. */
class Mixer {
  ctx?: AudioContext;
  private master?: GainNode;
  private buses = new Map<Bus, GainNode>();

  constructor(private volumes: Volumes) {}

  start(): boolean {
    if (this.ctx) return true;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    for (const b of ['music', 'ambience', 'sfx', 'ui', 'voice'] as Bus[]) {
      const g = this.ctx.createGain();
      g.connect(this.master);
      this.buses.set(b, g);
    }
    this.apply();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else void this.ctx?.resume();
    });
    return true;
  }

  bus(b: Bus): GainNode {
    return this.buses.get(b)!;
  }

  set(v: Volumes): void {
    this.volumes = v;
    this.apply();
  }

  private apply(): void {
    if (!this.ctx || !this.master) return;
    const v = this.volumes;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.muted ? 0 : v.master, t, 0.05);
    for (const [b, g] of this.buses) g.gain.setTargetAtTime(b === 'music' || b === 'ambience' ? v.music : v.effects, t, 0.05);
  }
}

interface LoopVoice {
  cue: string;
  file: string;
  el: HTMLAudioElement;
  gain: GainNode;
  handedOff: boolean;
}

/** A looping layer (music or ambience): streamed files, crossfaded. */
class LoopLayer {
  private current?: LoopVoice;
  private out?: GainNode; // between the voices and the bus: ducking

  constructor(
    private readonly mixer: Mixer,
    private readonly bus: Bus,
    private readonly baseUrl: string,
    private readonly wanted: () => string | null,
    private readonly fadeS: number,
    private readonly loopS: number,
  ) {}

  update(): void {
    const cue = resolveCue(this.wanted());
    if (cue === (this.current?.cue ?? null)) return;
    this.switchTo(cue, this.fadeS);
  }

  /** Lower this layer for `seconds` (a stinger plays over it). */
  duck(db: number, seconds: number): void {
    const ctx = this.mixer.ctx;
    if (!ctx || !this.out) return;
    const g = this.out.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(dbToGain(db), t + 0.3);
    g.setValueAtTime(dbToGain(db), t + Math.max(0.3, seconds - 0.5));
    g.linearRampToValueAtTime(1, t + seconds + 0.5);
  }

  private switchTo(cue: string | null, fade: number): void {
    const old = this.current;
    this.current = undefined;
    if (old) this.fadeOut(old, fade);
    const def: Cue | undefined = cue ? audioManifest.cues[cue] : undefined;
    if (!cue || !def || !this.mixer.ctx) return;
    this.current = this.start(cue, def, fade);
  }

  private start(cue: string, def: Cue, fade: number, previous?: string): LoopVoice {
    const ctx = this.mixer.ctx!;
    if (!this.out) {
      this.out = ctx.createGain();
      this.out.connect(this.mixer.bus(this.bus));
    }
    const file = pick(def.files, previous);
    const el = new Audio(`${this.baseUrl}${file}`);
    el.preload = 'auto';
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(def.volume ?? 1, ctx.currentTime + fade);
    ctx.createMediaElementSource(el).connect(gain);
    gain.connect(this.out);
    const voice: LoopVoice = { cue, file, el, gain, handedOff: false };
    el.addEventListener('timeupdate', () => {
      if (voice.handedOff || this.current !== voice || !isFinite(el.duration)) return;
      if (el.duration - el.currentTime <= this.loopS) this.next(voice, this.loopS);
    });
    el.addEventListener('ended', () => {
      if (this.current === voice && !voice.handedOff) this.next(voice, 0.2);
    });
    el.addEventListener('error', () => {
      if (this.current === voice) this.current = undefined; // missing file: stay silent, never throw
    });
    void el.play().catch(() => undefined);
    return voice;
  }

  /** Track end: the next take of the same cue, or whatever the game wants now (e.g. night fell). */
  private next(v: LoopVoice, fade: number): void {
    v.handedOff = true;
    const want = resolveCue(this.wanted());
    const def = want ? audioManifest.cues[want] : undefined;
    if (want === v.cue && def && !def.loop) {
      this.current = undefined;
      return this.fadeOut(v, fade);
    }
    if (want !== v.cue) return this.switchTo(want, this.fadeS);
    this.current = this.start(v.cue, def!, fade, v.file);
    this.fadeOut(v, fade);
  }

  private fadeOut(v: LoopVoice, fade: number): void {
    const ctx = this.mixer.ctx!;
    v.handedOff = true;
    const g = v.gain.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0, ctx.currentTime + fade);
    window.setTimeout(() => {
      v.el.pause();
      v.el.removeAttribute('src');
      v.gain.disconnect();
    }, fade * 1000 + 100);
  }
}

/** One-shots from decoded buffers. */
class OneShots {
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private lastFile = new Map<string, string>();
  private lastAt = new Map<string, number>();
  private playing: AudioBufferSourceNode[] = [];

  constructor(
    private readonly mixer: Mixer,
    private readonly baseUrl: string,
  ) {}

  /** Fetch and decode every one-shot file in the background, so the first play is instant. */
  preload(): void {
    for (const c of Object.values(audioManifest.cues)) if (!c.loop) c.files.forEach((f) => void this.load(f));
  }

  play(cue: string, onStinger?: (seconds: number) => void): void {
    const id = resolveCue(cue);
    const def = id ? audioManifest.cues[id] : undefined;
    const ctx = this.mixer.ctx;
    if (!id || !def || !ctx) return;
    const now = performance.now();
    if (now - (this.lastAt.get(id) ?? -Infinity) < (def.cooldownMs ?? COOLDOWN_MS)) return;
    this.lastAt.set(id, now);
    const file = pick(def.files, this.lastFile.get(id));
    this.lastFile.set(id, file);
    void this.load(file).then((buf) => {
      if (!buf) return;
      if (this.playing.length >= MAX_VOICES) this.playing.shift()?.stop();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const stinger = def.bus === 'music';
      if (!stinger) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH_JITTER;
      const gain = ctx.createGain();
      gain.gain.value = (def.volume ?? 1) * (stinger ? 1 : dbToGain((Math.random() * 2 - 1) * VOL_JITTER_DB));
      src.connect(gain).connect(this.mixer.bus(def.bus));
      src.onended = () => {
        this.playing = this.playing.filter((p) => p !== src);
        gain.disconnect();
      };
      this.playing.push(src);
      src.start();
      if (stinger) onStinger?.(buf.duration);
    });
  }

  private load(file: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(file);
    if (!p) {
      const ctx = this.mixer.ctx;
      p = ctx
        ? fetch(`${this.baseUrl}${file}`)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
            .then((b) => ctx.decodeAudioData(b))
            .catch(() => null)
        : Promise.resolve(null);
      if (ctx) this.buffers.set(file, p);
    }
    return p;
  }
}

/** Music + ambience + one-shots behind one object; main.ts owns it, everything else goes through audio/sound.ts. */
export class AudioDirector implements SoundSink {
  private readonly mixer: Mixer;
  private readonly music: LoopLayer;
  private readonly ambience: LoopLayer;
  private readonly shots: OneShots;
  private placeAmbience: string | null = null;
  private started = false;

  constructor(
    baseUrl: string,
    volumes: Volumes,
    wantedMusic: () => string | null,
    wantedAmbience: () => string | null, // the scene's own bed; a building panel's bed wins while it is open
  ) {
    this.mixer = new Mixer(volumes);
    this.music = new LoopLayer(this.mixer, 'music', baseUrl, wantedMusic, MUSIC_FADE_S, MUSIC_LOOP_S);
    this.ambience = new LoopLayer(this.mixer, 'ambience', baseUrl, () => this.placeAmbience ?? wantedAmbience(), AMBIENCE_FADE_S, AMBIENCE_LOOP_S);
    this.shots = new OneShots(this.mixer, baseUrl);
    const unlock = () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      if (!this.mixer.start()) return;
      this.started = true;
      void this.mixer.ctx!.resume();
      this.shots.preload();
      this.update();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  setVolumes(v: Volumes): void {
    this.mixer.set(v);
  }

  /** Re-check music and ambience (call on every scene change). */
  update(): void {
    if (!this.started) return;
    this.music.update();
    this.ambience.update();
  }

  play(cue: string): void {
    if (!this.started) return;
    this.shots.play(cue, (seconds) => this.music.duck(STINGER_DUCK_DB, seconds));
  }

  setPlaceAmbience(cue: string | null): void {
    if (cue === this.placeAmbience) return;
    this.placeAmbience = cue;
    if (this.started) this.ambience.update();
  }
}
