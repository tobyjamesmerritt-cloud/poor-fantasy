#!/usr/bin/env node
/**
 * Audio processing (DND-105): raw drop → trimmed, loudness-normalised MP3.
 * Spec: docs/audio.md §3 (loudness/file spec), §4 (naming), §9 (pipeline).
 *
 *   assets/sound-effects | sound-music | sounds-voice   (raw, git-ignored, any name)
 *        ↓  trim head/tail silence, fade tail, mono (sfx/ui/voice), 48 kHz,
 *           gain to the category LUFS target, limit, verify true peak ≤ −1 dBTP
 *   public/assets/audio/<bus>/<cue-id>_<nn>.mp3
 *
 * The cue list is audio-src/registry.csv. A row's `raw_file` names one or more
 * raw files (separate with ";") — each becomes one variation _01, _02, …
 * The script fills `files` and sets `status` to processed.
 *
 * Usage:
 *   node tools/audio-process.mjs --all              every row with a raw_file and no files yet
 *   node tools/audio-process.mjs <cue-id> [...]     just these cues
 *   node tools/audio-process.mjs --check            report the loudness of processed files only
 *   add --force to redo cues that already have files, --dry to change nothing
 *
 * Needs ffmpeg + ffprobe on PATH (Windows: winget install Gyan.FFmpeg), or set FFMPEG / FFPROBE.
 * Originals in the staging folders are never changed.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY = join(ROOT, 'audio-src', 'registry.csv');
const STAGING = ['assets/sound-effects', 'assets/sound-music', 'assets/sounds-voice'].map((d) => join(ROOT, d));
const OUT = join(ROOT, 'public', 'assets', 'audio');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';

/** Integrated loudness target (LUFS) per registry category, docs/audio.md §3. */
const TARGET = {
  music: -20, stinger: -18, ambience: -26,
  bark: -19, npc: -19, narration: -19,
  combat: -16, spell: -16, monster: -16,
  foley: -20, world: -20, ui: -24,
};
/** Length caps (seconds) per category, docs/audio.md §3 — warn only. */
const MAX_SECONDS = { ui: 0.4, combat: 0.8, spell: 2.5, stinger: 6, bark: 2 };
const TRUE_PEAK = -1.0; // dBTP ceiling for the final MP3
const LIMIT_DB = -1.6; // sample-peak limiter ceiling; margin for MP3 overshoot
const HEAD_SILENCE_DB = -50;
const TAIL_SILENCE_DB = -55;
const STEREO_BUSES = new Set(['music', 'ambience']);

// ---------- CSV (RFC 4180: quotes, commas and newlines inside quotes) ----------
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return { header, rows: body.map((r) => Object.fromEntries(header.map((h, j) => [h, r[j] ?? '']))) };
}
const csvField = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
function writeCsv(header, rows) {
  const lines = [header.join(','), ...rows.map((r) => header.map((h) => csvField(r[h] ?? '')).join(','))];
  writeFileSync(REGISTRY, lines.join('\n') + '\n');
}

// ---------- ffmpeg helpers ----------
function run(bin, args) {
  return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
}
function ffmpeg(args) {
  const r = spawnSync(FFMPEG, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr || r.error}`);
}
function duration(file) {
  return Number(run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());
}
/** Integrated loudness (LUFS) and true peak (dBTP) via the ebur128 filter. */
function measureFile(file, { loopShort = false } = {}) {
  // EBU R128 integrated loudness needs ≥ 400 ms blocks: a 0.2 s knock reads as silence (−70).
  // For gain decisions, short clips are looped to 3 s so the reading reflects the sound itself.
  const short = loopShort && duration(file) < 1.0;
  const input = short ? ['-stream_loop', '-1', '-i', file, '-t', '3'] : ['-i', file];
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', ...input, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`measure failed for ${file}: ${r.stderr}`);
  const summary = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const I = Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(summary)?.[1]);
  const tp = Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1]);
  return { lufs: Number.isFinite(I) ? I : -70, peak: Number.isFinite(tp) ? tp : -70 };
}

// ---------- processing ----------
function findRaw(name) {
  for (const dir of STAGING) {
    const p = join(dir, name);
    if (existsSync(p)) return p;
  }
  return null;
}
function nextFreeIndex(dir, id, taken) {
  for (let n = 1; n < 100; n++) {
    const name = `${id}_${String(n).padStart(2, '0')}.mp3`;
    if (!taken.has(name) && !existsSync(join(dir, name))) return name;
  }
  throw new Error(`no free variation slot for ${id}`);
}

/** One raw file → one processed MP3. Returns a report line. */
function processOne(row, rawPath, outPath, tmp) {
  const loop = row.loop === 'yes';
  const stereo = STEREO_BUSES.has(row.bus);
  const target = TARGET[row.category];
  if (target === undefined) throw new Error(`no loudness target for category "${row.category}"`);
  const before = measureFile(rawPath, { loopShort: true });

  // 1. Trim + fade + channels + rate → WAV (float). Loops keep their tails (the engine crossfades them).
  const trimmed = join(tmp, 'trim.wav');
  const chain = [];
  if (!loop) {
    chain.push(`silenceremove=start_periods=1:start_threshold=${HEAD_SILENCE_DB}dB:start_silence=0.005`);
    chain.push('areverse', `silenceremove=start_periods=1:start_threshold=${TAIL_SILENCE_DB}dB:start_silence=0.03`, 'areverse');
  }
  ffmpeg(['-hide_banner', '-y', '-i', rawPath, '-af', chain.length ? chain.join(',') : 'anull',
    '-ac', stereo ? '2' : '1', '-ar', '48000', '-c:a', 'pcm_f32le', trimmed]);
  const len = duration(trimmed);
  if (!(len > 0.02)) throw new Error('nothing left after trimming silence');
  const fadeLen = loop ? 0 : Math.min(0.05, Math.max(0.02, len * 0.1));

  // 2. Gain to target, limit, encode; verify true peak and back off if the MP3 overshoots.
  const measured = measureFile(trimmed, { loopShort: true }).lufs;
  if (measured <= -69) throw new Error('reads as silence — check the raw file');
  const gain = target - measured;
  let ceiling = LIMIT_DB;
  let after;
  for (let attempt = 0; attempt < 5; attempt++) {
    const af = [
      `volume=${gain.toFixed(2)}dB`,
      `alimiter=limit=${Math.pow(10, ceiling / 20).toFixed(4)}:attack=1:release=50:level=disabled`,
    ];
    if (fadeLen) af.push(`afade=t=out:st=${(len - fadeLen).toFixed(3)}:d=${fadeLen.toFixed(3)}`);
    ffmpeg(['-hide_banner', '-y', '-i', trimmed, '-af', af.join(','), '-ar', '48000',
      '-c:a', 'libmp3lame', '-b:a', stereo ? '160k' : '112k', '-write_xing', '1', outPath]);
    after = measureFile(outPath, { loopShort: true });
    if (after.peak <= TRUE_PEAK) break;
    ceiling -= after.peak - TRUE_PEAK + 0.3; // MP3 overshoot: limit harder, keep the loudness
  }
  const warn = [];
  if (after.peak > TRUE_PEAK) warn.push(`true peak ${after.peak.toFixed(1)} dBTP`);
  if (Math.abs(after.lufs - target) > 1.5) warn.push(`${(after.lufs - target).toFixed(1)} LU off target (heavy limiting: very peaky raw)`);
  const outLen = duration(outPath);
  const cap = MAX_SECONDS[row.category];
  if (cap && outLen > cap) warn.push(`${outLen.toFixed(2)} s is over the ${cap} s cap for ${row.category} — trim or regenerate shorter`);
  return { before, after, target, len: outLen, rawLen: duration(rawPath), warn };
}

function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const dry = args.includes('--dry');
  const all = args.includes('--all');
  const check = args.includes('--check');
  const ids = args.filter((a) => !a.startsWith('--'));
  try { run(FFMPEG, ['-version']); } catch { console.error('ffmpeg not found — install it (Windows: winget install Gyan.FFmpeg) or set FFMPEG'); process.exit(1); }

  const { header, rows } = parseCsv(readFileSync(REGISTRY, 'utf8'));
  if (!header.includes('files')) header.splice(header.indexOf('raw_file') + 1, 0, 'files');
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const id of ids) if (!byId.has(id)) { console.error(`unknown cue id: ${id}`); process.exit(1); }

  if (check) {
    for (const r of rows.filter((r) => r.files)) for (const f of r.files.split(';')) {
      const m = measureFile(join(OUT, f));
      console.log(`${f.padEnd(44)} ${m.lufs.toFixed(1).padStart(6)} LUFS  ${m.peak.toFixed(1).padStart(5)} dBTP  (target ${TARGET[r.category]})`);
    }
    return;
  }

  const todo = rows.filter((r) => r.raw_file && (ids.length ? ids.includes(r.id) : all) && (force || !r.files));
  if (!todo.length) { console.log(all || ids.length ? 'Nothing to do (use --force to redo processed cues).' : 'Usage: --all | <cue-id> … [--force] [--dry] | --check'); return; }

  const tmp = join(tmpdir(), `audio-process-${process.pid}`);
  mkdirSync(tmp, { recursive: true });
  let failed = 0;
  try {
    for (const row of todo) {
      const dir = join(OUT, row.bus);
      if (!dry) mkdirSync(dir, { recursive: true });
      const taken = new Set();
      // --force overwrites the existing variations in place (same names), then adds new ones.
      const reuse = force && row.files ? row.files.split(';').map((f) => f.split('/').pop()) : [];
      const outFiles = [];
      for (const raw of row.raw_file.split(';').map((s) => s.trim()).filter(Boolean)) {
        const rawPath = findRaw(raw);
        if (!rawPath) { console.log(`✗ ${row.id}: raw file not found in staging: ${raw}`); failed++; continue; }
        const name = reuse.length ? reuse.shift() : nextFreeIndex(dir, row.id, taken);
        taken.add(name);
        if (dry) { console.log(`· ${row.id}: ${raw} → ${row.bus}/${name}`); continue; }
        try {
          const r = processOne(row, rawPath, join(dir, name), tmp);
          outFiles.push(`${row.bus}/${name}`);
          console.log(`✓ ${`${row.bus}/${name}`.padEnd(36)} ${r.before.lufs.toFixed(1).padStart(6)} → ${r.after.lufs.toFixed(1).padStart(6)} LUFS (target ${r.target})  peak ${r.before.peak.toFixed(1).padStart(5)} → ${r.after.peak.toFixed(1).padStart(5)} dBTP  ${r.rawLen.toFixed(2)} → ${r.len.toFixed(2)} s${r.warn.length ? '  ⚠ ' + r.warn.join('; ') : ''}`);
        } catch (e) { console.log(`✗ ${row.id}: ${e.message.split('\n').slice(-3).join(' ')}`); failed++; }
      }
      if (!dry && outFiles.length) { row.files = outFiles.join(';'); if (row.status === 'raw' || row.status === 'needed') row.status = 'processed'; }
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  if (!dry) writeCsv(header, rows);
  if (failed) { console.log(`${failed} file(s) failed`); process.exit(1); }
}

main();
