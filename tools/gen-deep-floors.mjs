#!/usr/bin/env node
/**
 * Generates the deeper floors of the two starter dungeons (DND-96):
 *   hollow-cave-3, hollow-cave-4   (the Gnawed Deep, the Owlbear's Den)
 *   old-keep-3, old-keep-4         (the Dungeons, the Warden's Crypt)
 * and adds a "Stairs Down" to the existing hollow-cave-depths / old-keep-cellars maps.
 *
 * Floors are described as rectangles to carve out of solid rock (x, y, w, h), plus doors,
 * stairs and spots; the build step checks that everything is reachable from the entrance.
 *
 * Like gen-locations.mjs: once a map has been edited in Tiled, DO NOT regenerate it.
 *   node tools/gen-deep-floors.mjs              (refuses to overwrite; patches stairs once)
 *   node tools/gen-deep-floors.mjs --force 3    (regenerate every floor whose id ends in 3)
 *   SHOW=1 node tools/gen-deep-floors.mjs       (print the floors)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BATTLE = 1;
const DUNGEON = 199;
const d = (id) => DUNGEON + id;

const DUNGEON_PROPS = {
  0: { blocked: true, material: 'rock' },
  12: { blocked: true, material: 'rock' },
  24: { blocked: true, material: 'rock' },
  31: { blocked: true, material: 'stone' },
  40: { blocked: true, material: 'stone' },
  45: { door: true },
  57: { blocked: true, material: 'stone' },
  58: { blocked: true, material: 'stone' },
  59: { blocked: true, material: 'stone' },
  66: { blocked: true, material: 'wood' },
  79: { blocked: true, material: 'wood' },
  89: { prop: 'chest' },
};
const BATTLE_PROPS = { 94: { blocked: true, material: 'tree' }, 112: { blocked: true, material: 'tree' } };
const tileset = (firstgid, name, image, w, cols, count, props) => ({
  firstgid, name, image, imagewidth: w, imageheight: 176, tilewidth: 16, tileheight: 16, columns: cols, tilecount: count, margin: 0, spacing: 0,
  tiles: Object.entries(props).map(([id, p]) => ({
    id: Number(id),
    properties: Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'boolean' ? 'bool' : 'string', value })),
  })),
});
const TILESETS = [
  tileset(BATTLE, 'tiny-battle', '../tiles/tiny-battle.png', 288, 18, 198, BATTLE_PROPS),
  tileset(DUNGEON, 'tiny-dungeon', '../tiles/tiny-dungeon.png', 192, 12, 132, DUNGEON_PROPS),
];

const makeRand = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const rand = makeRand(11);
const pick = (a) => a[Math.floor(rand() * a.length)];
const STYLE = {
  cave: { floor: () => pick([d(48), d(48), d(48), d(49), d(50)]), wall: () => pick([d(0), d(0), d(12), d(24)]) },
  ruins: { floor: () => pick([d(42), d(48), d(48), d(49)]), wall: () => pick([d(40), d(40), d(57), d(58), d(59)]) },
};

const N = 16;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const up = (to) => ({ name: 'Stairs Up', to, link: 'Stairs Down', dir: 'up', facing: 'w', description: 'Worn steps climb back toward the light.' });
const down = (to, description) => ({ name: 'Stairs Down', to, link: 'Stairs Up', dir: 'down', facing: 'e', description });

// --- the four floors ---------------------------------------------------------
// rects = [x, y, w, h] carved open; doors = single squares drawn as iron doors; '<' on the west border
const FLOORS = {
  'hollow-cave-3': {
    style: 'cave',
    rects: [[1, 2, 4, 3], [5, 3, 5, 1], [8, 4, 1, 1], [6, 5, 5, 4], [9, 1, 1, 2], [9, 1, 6, 1], [14, 2, 1, 5], [14, 7, 1, 2], [9, 9, 6, 4], [7, 9, 1, 3], [2, 11, 6, 1], [2, 5, 1, 4], [1, 9, 3, 2]],
    doors: [],
    marks: { '<': [0, 3], '@': [1, 3], '>': [15, 12] },
    stairs: { '<': up('hollow-cave-depths'), '>': down('hollow-cave-4', 'The tunnel drops away, the walls scored with deep parallel gouges.') },
    spots: {
      a: { at: [8, 7], type: 'fight', name: 'Spider Hollow', encounter: 'hollow-webs', description: 'Silk hangs across the cavern like sails. Eight eyes catch the light.' },
      b: { at: [11, 10], type: 'fight', name: 'Pack Lair', encounter: 'hollow-pack', description: 'A wide, dry den littered with gnawed bones. Low growls rise from the dark.' },
      c: { at: [2, 11], type: 'chest', name: 'Gnawed Satchel', description: 'A leather satchel, chewed open and dragged into a corner.' },
      d: { at: [1, 10], type: 'chest', name: 'Dead Adventurer', description: 'A skeleton in rusted mail, curled in the alcove where it crawled to die.' },
      t: { at: [12, 1], type: 'text', name: 'Bone Pile', description: 'Rat bones, bat bones, and then something much bigger: a bear\'s skull, cracked open like a nut.' },
    },
  },
  'hollow-cave-4': {
    style: 'cave',
    rects: [[1, 12, 4, 3], [5, 13, 8, 1], [12, 8, 1, 5], [6, 2, 9, 6], [8, 9, 1, 4]],
    doors: [],
    marks: { '<': [0, 13], '@': [1, 13] },
    stairs: { '<': up('hollow-cave-3') },
    spots: {
      a: { at: [6, 13], type: 'fight', name: 'Rat Midden', encounter: 'hollow-midden', description: 'A drift of gnawed bones and droppings. The rats have been fed well down here.' },
      b: { at: [10, 4], type: 'fight', name: 'Owlbear Den', encounter: 'hollow-owlbear', description: 'A vast, stinking den of torn bedding and feathers. Something huge lifts its head and hoots, very softly.' },
      c: { at: [8, 9], type: 'chest', name: 'Old Satchel', description: 'Tucked away at the end of a side passage, as if something were saving it.' },
      d: { at: [14, 7], type: 'chest', name: 'Dead Poacher', description: 'A skeleton with a rusted trap still clamped to one boot.' },
      t: { at: [12, 10], type: 'text', name: 'Fresh Tracks', description: 'Huge three-toed prints in the mud, pointing up the passage. They are not old.' },
      u: { at: [3, 13], type: 'text', name: 'Deep Gouges', description: 'Claw marks cut into the rock at the height of a tall man\'s head. Whatever lives here has been sharpening itself.' },
    },
  },
  'old-keep-3': {
    style: 'ruins',
    rects: [[1, 1, 4, 2], [1, 3, 1, 5], [1, 7, 10, 1], [3, 4, 3, 2], [7, 4, 3, 2], [3, 9, 3, 2], [7, 9, 3, 2], [11, 5, 4, 5]],
    doors: [[4, 6], [8, 6], [4, 8], [8, 8]],
    marks: { '<': [0, 1], '@': [1, 1], '>': [15, 7] },
    stairs: { '<': up('old-keep-cellars'), '>': down('old-keep-4', 'A narrow stair descends, and the air grows colder with every step.') },
    spots: {
      a: { at: [6, 7], type: 'fight', name: 'Cell Block', encounter: 'keep-prisoners', description: 'The cell doors hang open. Whoever was locked in here never stopped trying to leave.' },
      b: { at: [13, 7], type: 'fight', name: 'Gaoler Hall', encounter: 'keep-gaoler', description: 'A great misshapen figure sits at a table of chains, a ring of keys at its belt. It rises.' },
      c: { at: [4, 4], type: 'chest', name: 'Prisoner Bundle', description: 'A bundle of rags that someone hid in the straw and never came back for.' },
      d: { at: [14, 9], type: 'chest', name: 'Gaoler Strongbox', description: 'A battered iron box chained to the wall. The chain has been bitten through.' },
      e: { at: [8, 10], type: 'chest', name: 'Forgotten Cache', description: 'Loose stones behind a cell cot hide a small cache.' },
      t: { at: [8, 4], type: 'text', name: 'Scratched Wall', description: 'Tally marks cover the wall in rows. Over them, in a shaky hand: THE LORD LIVES BELOW AND HE IS STILL GIVING ORDERS.' },
      u: { at: [4, 10], type: 'text', name: 'Cell Tally', description: 'A prisoner counted days here. The count stops at sixty, and the last mark is a long scratch of the nail.' },
    },
  },
  'old-keep-4': {
    style: 'ruins',
    rects: [[1, 1, 4, 3], [5, 2, 4, 1], [8, 2, 1, 9], [4, 5, 3, 2], [4, 8, 3, 2], [10, 5, 3, 2], [10, 8, 3, 2], [5, 12, 8, 3]],
    doors: [[7, 5], [7, 8], [9, 5], [9, 8], [8, 11]],
    marks: { '<': [0, 2], '@': [1, 2] },
    stairs: { '<': up('old-keep-3') },
    spots: {
      a: { at: [8, 4], type: 'fight', name: 'Honour Guard', encounter: 'keep-honour-guard', description: 'Suits of armour stand at attention along the gallery. As you pass, the helms turn to follow you.' },
      b: { at: [8, 13], type: 'fight', name: 'Warden Tomb', encounter: 'keep-warden', description: 'A bier of black stone, and on it a lean figure in a rotted cloak. It sits up. "Who walks the keep without my leave?"' },
      c: { at: [5, 5], type: 'chest', name: 'Funeral Offerings', description: 'Coins, rings and a small shrine left for a lord long dead. Some of it has not been touched in a century.' },
      d: { at: [11, 9], type: 'chest', name: 'Sealed Niche', description: 'A niche sealed with a slab of stone. Someone has levered it open before you.' },
      e: { at: [12, 13], type: 'chest', name: 'Warden Strongbox', description: 'A heavy iron box at the foot of the bier. The Warden never let it out of sight.' },
      t: { at: [3, 2], type: 'text', name: 'Carved Names', description: 'The names of the keep\'s lords are cut into the wall, oldest first. The last one has been scratched out.' },
      u: { at: [5, 9], type: 'text', name: 'Broken Sarcophagus', description: 'A stone lid, shoved aside from within. The sarcophagus is empty.' },
    },
  },
};

// --- build -------------------------------------------------------------------
function layout(id, f) {
  const rows = Array.from({ length: N }, () => Array(N).fill('#'));
  for (const [x, y, w, h] of f.rects) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rows[y + j][x + i] = '.';
  for (const [x, y] of f.doors) rows[y][x] = 'D';
  for (const [c, [x, y]] of Object.entries(f.marks)) rows[y][x] = c;
  for (const [c, s] of Object.entries(f.spots)) {
    const [x, y] = s.at;
    if (rows[y][x] !== '.') throw new Error(`${id}: spot "${s.name}" at (${x},${y}) is not on open floor ("${rows[y][x]}")`);
    rows[y][x] = c;
  }
  return rows.map((r) => r.join(''));
}

function build(id, f) {
  const rows = layout(id, f);
  const st = STYLE[f.style];
  const ground = [];
  const structures = [];
  const objects = [];
  let entrance;
  const obj = (name, type, x, y, props = {}) =>
    objects.push({ id: objects.length + 1, name, type, x: x * 16, y: y * 16, width: 16, height: 16, rotation: 0, visible: true, properties: Object.entries(props).map(([n, v]) => ({ name: n, type: 'string', value: v })) });
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      let s = 0;
      if (c === '#') s = st.wall();
      else if (c === 'D') s = d(45);
      else if (c === '@') { entrance = { x, y }; obj('Entrance', 'entrance', x, y, { facing: 'e' }); }
      else if (c === '<' || c === '>') { const { name, ...props } = f.stairs[c]; obj(name, 'stairs', x, y, props); }
      else if (/[a-z]/.test(c)) {
        const { type, name, at, ...props } = f.spots[c];
        if (type === 'chest') s = d(89);
        obj(name, type, x, y, props);
      }
      ground.push(c === '<' || c === '>' ? d(21) : st.floor());
      structures.push(s);
    });
  });
  if (!entrance) throw new Error(`${id}: no entrance`);
  const opn = (x, y) => x >= 0 && y >= 0 && x < N && y < N && rows[y][x] !== '#';
  const seen = new Set([`${entrance.x},${entrance.y}`]);
  const q = [entrance];
  while (q.length) {
    const p = q.shift();
    for (const [dx, dy] of DIRS) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (opn(n.x, n.y) && !seen.has(`${n.x},${n.y}`)) { seen.add(`${n.x},${n.y}`); q.push(n); }
    }
  }
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (opn(x, y) && !seen.has(`${x},${y}`)) throw new Error(`${id}: (${x},${y}) "${c}" is unreachable from the entrance\n${rows.join('\n')}`);
  }));
  const layer = (lid, name, data) => ({ id: lid, name, type: 'tilelayer', width: N, height: N, x: 0, y: 0, opacity: 1, visible: true, data });
  return {
    compressionlevel: -1, infinite: false, orientation: 'orthogonal', renderorder: 'right-down', tiledversion: '1.11.0', type: 'map', version: '1.10',
    width: N, height: N, tilewidth: 16, tileheight: 16, nextlayerid: 4, nextobjectid: objects.length + 1, tilesets: TILESETS,
    layers: [layer(1, 'ground', ground), layer(2, 'structures', structures), { id: 3, name: 'spots', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects }],
  };
}

// --- add stairs down to the existing second floors (once) ----------------------
const PATCHES = {
  'hollow-cave-depths': { at: [15, 1], props: down('hollow-cave-3', 'The passage plunges deeper. The claw marks on the walls get higher.') },
  'old-keep-cellars': { at: [15, 9], props: down('old-keep-3', 'A bricked-up archway, broken through from the other side, and stairs beyond.') },
};
function patch(id, { at: [x, y], props }) {
  const file = `public/assets/maps/${id}.json`;
  const raw = readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const m = JSON.parse(raw);
  const spots = m.layers.find((l) => l.name === 'spots');
  if (spots.objects.some((o) => o.type === 'stairs' && o.properties.some((p) => p.name === 'dir' && p.value === 'down'))) return console.log(`skip ${file} (already has stairs down)`);
  const idx = y * m.width + x;
  m.layers.find((l) => l.name === 'structures').data[idx] = 0;
  m.layers.find((l) => l.name === 'ground').data[idx] = d(21);
  const { name, ...rest } = props;
  spots.objects.push({ id: m.nextobjectid, name, type: 'stairs', x: x * 16, y: y * 16, width: 16, height: 16, rotation: 0, visible: true, properties: Object.entries(rest).map(([n, v]) => ({ name: n, type: 'string', value: v })) });
  m.nextobjectid += 1;
  writeFileSync(file, JSON.stringify(m).replace(/\n/g, eol) + eol);
  console.log(`patched ${file}: stairs down at (${x},${y})`);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
for (const [id, f] of Object.entries(FLOORS)) {
  if (only.length && !only.some((o) => id.endsWith(`-${o}`))) continue;
  const file = `public/assets/maps/${id}.json`;
  if (existsSync(file) && !(force && only.length)) { console.log(`skip ${file} (exists; use --force <floor number>)`); continue; }
  writeFileSync(file, JSON.stringify(build(id, f)) + '\n');
  console.log(`wrote ${file}`);
  if (process.env.SHOW) console.log(layout(id, f).join('\n'));
}
if (!only.length) for (const [id, p] of Object.entries(PATCHES)) patch(id, p);
