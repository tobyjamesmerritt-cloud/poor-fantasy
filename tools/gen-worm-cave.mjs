#!/usr/bin/env node
/**
 * Generates the five floors of the Tunnel Worm's cave (world site "worm-cave"):
 *   public/assets/maps/worm-cave-1.json … worm-cave-5.json
 *
 * Floor 1 (the kobold warren) is hand-drawn below, with doors and chests. Floors 2–5 are
 * dug by a seeded tunnelling pass (organic dirt tunnels and a few chambers), then fights,
 * chests (the "remains" of earlier adventurers), stairs and notes are placed by distance
 * from the entrance — the further down, the fewer real chests and the more bodies.
 *
 * Like gen-locations.mjs: once a map has been edited in Tiled, DO NOT regenerate it.
 *   node tools/gen-worm-cave.mjs              (refuses to overwrite)
 *   node tools/gen-worm-cave.mjs --force 3    (regenerate floor 3 only)
 */
import { existsSync, writeFileSync } from 'node:fs';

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
  89: { prop: 'chest' },
};
const BATTLE_PROPS = {
  94: { blocked: true, material: 'tree' },
  112: { blocked: true, material: 'tree' },
};
const tileset = (firstgid, name, image, w, cols, count, props) => ({
  firstgid,
  name,
  image,
  imagewidth: w,
  imageheight: 176,
  tilewidth: 16,
  tileheight: 16,
  columns: cols,
  tilecount: count,
  margin: 0,
  spacing: 0,
  tiles: Object.entries(props).map(([id, p]) => ({
    id: Number(id),
    properties: Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'boolean' ? 'bool' : 'string', value })),
  })),
});
const TILESETS = [
  tileset(BATTLE, 'tiny-battle', '../tiles/tiny-battle.png', 288, 18, 198, BATTLE_PROPS),
  tileset(DUNGEON, 'tiny-dungeon', '../tiles/tiny-dungeon.png', 192, 12, 132, DUNGEON_PROPS),
];

// --- seeded random ----------------------------------------------------------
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

const N = 16;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const FACE = { '1,0': 'e', '-1,0': 'w', '0,1': 's', '0,-1': 'n' };

// --- floor 1: the kobold warren (hand-drawn) --------------------------------
// '#' wall  '.' floor  'D' door  '>' stairs down  '@' entrance  'X' exit  letters = spots
const WARREN = [
  '################',
  '#>.....#.......#',
  '#.####.#.#####.#',
  '#.#c..D#t#...#.#',
  '#.#.##.###.b.#.#',
  '#.#......#...#.#',
  '#.########.###.#',
  '#..........D...#',
  '####.#####.#.###',
  '#....#....D.#..#',
  '#.####.####.##.#',
  '#.#k...#.......#',
  '#.#.####.####.##',
  '#...#a.....#...#',
  '#######@########',
  '#######X########',
];
const WARREN_SPOTS = {
  c: { type: 'chest', name: 'Kobold Strongroom', description: 'Behind a door of lashed planks, the warren keeps what it has stolen.' },
  k: { type: 'chest', name: 'Kobold Larder', description: 'A cache of stolen goods, half of it spoiled.' },
  t: { type: 'text', name: 'Painted Warning', description: 'A crude dragon is painted on the wall in red clay. Below it, in Draconic, a warning: THIS IS A GOOD HOLE. GO AWAY.' },
  a: { type: 'fight', name: 'Guard Post', encounter: 'worm-kobold-guard', description: 'Yips and the scrape of daggers. Small scaly shapes scramble out of the dark.' },
  b: { type: 'fight', name: 'Warren Hall', encounter: 'worm-kobold-hall', description: 'A low hall hung with scavenged pots. The kobolds here are not going to let you past.' },
};
const WARREN_STAIRS = { '>': { name: 'Stairs Down', to: 'worm-cave-2', link: 'Stairs Up', dir: 'down', facing: 'w', description: 'A tunnel slopes steeply down, the walls slick with old clay.' } };

// --- floors 2–5: dug tunnels -------------------------------------------------
const FLOORS = {
  2: {
    seed: 21,
    fights: [
      { frac: 0.45, name: 'Spider Burrow', encounter: 'worm-burrows-spiders', description: 'Silk hangs across the tunnel like laundry. Something large moves behind it.' },
      { frac: 0.8, name: 'Bat Roost', encounter: 'worm-burrows-bats', description: 'The roof is alive with leathery bodies, and they are waking up.' },
    ],
    chests: [{ name: 'Collapsed Prospector', description: 'A skeleton lies under a fall of earth, one hand still gripping a satchel.' }],
    texts: [{ frac: 0.3, name: 'Gnawed Timbers', description: 'Rotten props hold up the roof. Someone dug here long before the kobolds.' }],
  },
  3: {
    seed: 33,
    fights: [
      { frac: 0.4, name: 'Old Diggings', encounter: 'worm-diggings-dead', description: 'Picks and shovels lie where they fell. The miners who dropped them are still on their feet.' },
      { frac: 0.8, name: 'Ankheg Run', encounter: 'worm-diggings-ankheg', description: 'The floor has been churned to loose soil. Something huge has been tunnelling under it.' },
    ],
    chests: [
      { name: 'Fallen Miner', description: 'A skeleton in the remains of a leather apron, a purse still at its belt.' },
      { name: 'Sealed Powder Keg Crate', description: 'A mining crate, nailed shut and forgotten.' },
    ],
    texts: [{ frac: 0.25, name: 'Tally Marks', description: 'A tally of days is scratched into the wall. It stops at forty-one.' }],
  },
  4: {
    seed: 47,
    fights: [
      { frac: 0.4, name: 'Bone Gallery', encounter: 'worm-galleries-bones', description: 'Skeletons sit in rows along the walls, as if waiting. They are not waiting for you to leave.' },
      { frac: 0.8, name: 'Ghoul Warren', encounter: 'worm-galleries-ghouls', description: 'The smell reaches you first. Pale shapes crouch over something that was recently alive.' },
    ],
    chests: [
      { name: 'Adventurer\'s Bones', description: 'A skeleton in rusted mail, sword still in hand. Its pack is heavy.' },
      { name: 'Huddled Remains', description: 'Three skeletons huddle together at a dead end, holding a lantern that went out long ago.' },
      { name: 'Priest\'s Remains', description: 'A skeleton in a holy robe clutches a leather satchel to its chest.' },
    ],
    texts: [{ frac: 0.3, name: 'Last Words', description: 'In charcoal on the wall: IT IS NOT A CAVE. IT IS A THROAT.' }],
  },
  5: {
    seed: 59,
    lair: true,
    fights: [{ frac: 1, name: "The Worm's Maw", encounter: 'worm-lair', description: 'The tunnel opens into a vast, smooth-walled cavern. The floor trembles. Then it rises.' }],
    chests: [
      { name: 'Last Expedition', description: 'The remains of a whole party lie here, picked clean. They carried well.' },
      { name: "The Worm's Hoard", description: 'Everything the worm could not digest has been swept into a heap against the wall.' },
    ],
    texts: [{ frac: 0.5, name: 'Smooth Walls', description: 'The walls here are polished glass-smooth. Nothing dug these tunnels but the thing that lives at the end of them.' }],
  },
};

const open = (g, x, y) => x >= 1 && y >= 1 && x <= N - 2 && y <= N - 2 && g[y][x] === 0;
const openCount = (g) => g.flat().filter((v) => v === 0).length;

function dig(floor, cfg) {
  const rand = makeRand(cfg.seed);
  const g = Array.from({ length: N }, () => Array(N).fill(1));
  const carve = (x, y) => {
    if (x >= 1 && y >= 1 && x <= N - 2 && y <= N - 2) g[y][x] = 0;
  };
  const room = (x, y, w, h) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) carve(x + i, y + j);
  };
  const ey = 2 + Math.floor(rand() * (N - 5));
  carve(1, ey);
  if (cfg.lair) room(8, 4, 6, 7); // the worm's cavern, far from the way in
  const cells = () => g.flatMap((row, y) => row.map((v, x) => (v === 0 ? [x, y] : null)).filter(Boolean));
  const target = cfg.lair ? 84 : 72;
  let guard = 0;
  while (openCount(g) < target && guard++ < 400) {
    const from = cells();
    let [x, y] = from[Math.floor(rand() * from.length)];
    const [dx, dy] = DIRS[Math.floor(rand() * 4)];
    const len = 3 + Math.floor(rand() * 5);
    for (let k = 0; k < len; k++) {
      x += dx;
      y += dy;
      carve(x, y);
      if (rand() < 0.22) carve(x + dy, y + dx); // sometimes two wide
    }
    if (rand() < 0.18) room(x - 1, y - 1, 3 + Math.floor(rand() * 2), 3); // a small chamber
  }
  // join any pocket that ended up cut off, by digging a straight L to the main tunnels
  for (let again = 0; again < 40; again++) {
    const seen = flood(g, 1, ey);
    const lost = cells().filter(([x, y]) => !seen.has(`${x},${y}`));
    if (!lost.length) break;
    const [lx, ly] = lost[0];
    const reached = [...seen].map((s) => s.split(',').map(Number)).sort((a, b) => Math.abs(a[0] - lx) + Math.abs(a[1] - ly) - (Math.abs(b[0] - lx) + Math.abs(b[1] - ly)))[0];
    let [x, y] = [lx, ly];
    while (x !== reached[0]) { x += Math.sign(reached[0] - x); carve(x, y); }
    while (y !== reached[1]) { y += Math.sign(reached[1] - y); carve(x, y); }
  }
  return { g, ey };
}

function flood(g, sx, sy) {
  const seen = new Set([`${sx},${sy}`]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (open(g, nx, ny) && !seen.has(`${nx},${ny}`)) { seen.add(`${nx},${ny}`); q.push([nx, ny]); }
    }
  }
  return seen;
}

function distances(g, sx, sy) {
  const dist = new Map([[`${sx},${sy}`, 0]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (open(g, nx, ny) && !dist.has(`${nx},${ny}`)) { dist.set(`${nx},${ny}`, dist.get(`${x},${y}`) + 1); q.push([nx, ny]); }
    }
  }
  return dist;
}

const neighbours = (g, x, y) => DIRS.filter(([dx, dy]) => open(g, x + dx, y + dy)).length;

/** Lay a dug floor out as the same character rows the hand-drawn warren uses. */
function layOut(floor, cfg) {
  const { g, ey } = dig(floor, cfg);
  const rows = g.map((r) => r.map((v) => (v ? '#' : '.')));
  const dist = distances(g, 1, ey);
  const taken = new Set(['1,' + ey]);
  const spots = {};
  const stairs = {};
  let letter = 97; // 'a'
  const mark = (x, y, spot) => {
    const c = String.fromCharCode(letter++);
    rows[y][x] = c;
    spots[c] = spot;
    taken.add(`${x},${y}`);
  };
  // stairs up on the west border, the entrance in front of them
  rows[ey][0] = '<';
  rows[ey][1] = '@';
  stairs['<'] = { name: 'Stairs Up', to: `worm-cave-${floor - 1}`, link: 'Stairs Down', dir: 'up', facing: 'w', description: 'Steps of packed earth climb back toward the kobolds.' };

  const byDistance = [...dist.entries()].map(([k, v]) => ({ x: Number(k.split(',')[0]), y: Number(k.split(',')[1]), v })).sort((a, b) => a.v - b.v);
  const far = byDistance[byDistance.length - 1].v;
  const free = (c) => !taken.has(`${c.x},${c.y}`) && c.v >= 3 && ![...taken].some((t) => { const [tx, ty] = t.split(',').map(Number); return Math.abs(tx - c.x) + Math.abs(ty - c.y) < 2; });

  // stairs down: the farthest square beside the border
  if (!cfg.lair) {
    const edge = byDistance.filter((c) => c.x === N - 2 || c.y === 1 || c.y === N - 2).sort((a, b) => b.v - a.v)[0];
    if (!edge) throw new Error(`floor ${floor}: nowhere for the stairs down`);
    const [dx, dy] = edge.x === N - 2 ? [1, 0] : edge.y === 1 ? [0, -1] : [0, 1];
    rows[edge.y + dy][edge.x + dx] = '>';
    taken.add(`${edge.x},${edge.y}`);
    stairs['>'] = { name: 'Stairs Down', to: `worm-cave-${floor + 1}`, link: 'Stairs Up', dir: 'down', facing: FACE[`${dx},${dy}`], description: 'The tunnel drops away into warmer, drier dark.' };
  }
  // fights then notes: the nearest free square at that fraction of the way down
  const place = (frac, wantOpen) => {
    const goal = Math.round(far * frac);
    const pool = byDistance.filter((c) => free(c) && (!wantOpen || neighbours(g, c.x, c.y) >= 2));
    if (!pool.length) throw new Error(`floor ${floor}: no free square near ${frac}`);
    return pool.sort((a, b) => Math.abs(a.v - goal) - Math.abs(b.v - goal))[0];
  };
  for (const f of cfg.fights) {
    const { frac, name, encounter, description } = f;
    if (cfg.lair) {
      // the worm sits in the middle of the cavern, so the party walks into it
      const cx = 10, cy = 7;
      mark(cx, cy, { type: 'fight', name, encounter, description });
      continue;
    }
    const c = place(frac, true);
    mark(c.x, c.y, { type: 'fight', name, encounter, description });
  }
  for (const t of cfg.texts ?? []) {
    const c = place(t.frac, false);
    mark(c.x, c.y, { type: 'text', name: t.name, description: t.description });
  }
  // chests live in dead ends first, farthest from the entrance (they are the remains of earlier parties)
  const ends = byDistance.filter((c) => free(c) && neighbours(g, c.x, c.y) === 1).sort((a, b) => b.v - a.v);
  const rest = byDistance.filter((c) => free(c) && neighbours(g, c.x, c.y) >= 2).sort((a, b) => b.v - a.v);
  for (const ch of cfg.chests) {
    const c = [...ends, ...rest].find(free);
    if (!c) throw new Error(`floor ${floor}: no square for ${ch.name}`);
    mark(c.x, c.y, { type: 'chest', name: ch.name, description: ch.description });
  }
  return { rows: rows.map((r) => r.join('')), spots, stairs };
}

// --- tiles ---------------------------------------------------------------------
const rand = makeRand(7);
const pick = (a) => a[Math.floor(rand() * a.length)];
const floorTile = () => pick([d(48), d(48), d(48), d(49), d(50)]);
const wallTile = () => pick([d(0), d(0), d(12), d(24)]);

function build(id, loc) {
  const H = loc.rows.length;
  const W = loc.rows[0].length;
  const ground = [];
  const structures = [];
  const objects = [];
  let entrance;
  const obj = (name, type, x, y, props = {}) =>
    objects.push({
      id: objects.length + 1,
      name,
      type,
      x: x * 16,
      y: y * 16,
      width: 16,
      height: 16,
      rotation: 0,
      visible: true,
      properties: Object.entries(props).map(([n, v]) => ({ name: n, type: 'string', value: v })),
    });
  loc.rows.forEach((row, y) => {
    if (row.length !== W) throw new Error(`${id} row ${y} has ${row.length} chars, expected ${W}`);
    [...row].forEach((c, x) => {
      let s = 0;
      if (c === '#') s = wallTile();
      else if (c === 'D') s = d(45);
      else if (c === 'X') obj('Exit', 'exit', x, y);
      else if (c === '@') {
        entrance = { x, y };
        obj('Entrance', 'entrance', x, y, { facing: loc.facing });
      } else if (c === '<' || c === '>') {
        const { name, ...props } = loc.stairs[c];
        obj(name, 'stairs', x, y, props);
      } else if (/[a-z]/.test(c)) {
        const sp = loc.spots[c];
        if (!sp) throw new Error(`${id}: no spot defined for "${c}"`);
        const { type, name, ...props } = sp;
        if (type === 'chest') s = d(89);
        obj(name, type, x, y, props);
      } else if (c !== '.') throw new Error(`${id}: unknown map character "${c}"`);
      ground.push(c === 'X' || c === '<' || c === '>' ? d(21) : floorTile());
      structures.push(s);
    });
  });
  if (!entrance) throw new Error(`${id}: no entrance\n${loc.rows.join('\n')}`);
  const opn = (x, y) => x >= 0 && y >= 0 && x < W && y < H && loc.rows[y][x] !== '#';
  const seen = new Set([`${entrance.x},${entrance.y}`]);
  const q = [entrance];
  while (q.length) {
    const p = q.shift();
    for (const [dx, dy] of DIRS) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (opn(n.x, n.y) && !seen.has(`${n.x},${n.y}`)) { seen.add(`${n.x},${n.y}`); q.push(n); }
    }
  }
  loc.rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (opn(x, y) && !seen.has(`${x},${y}`)) throw new Error(`${id}: (${x},${y}) "${c}" is unreachable from the entrance`);
  }));
  const layer = (lid, name, data) => ({ id: lid, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data });
  return {
    compressionlevel: -1, infinite: false, orientation: 'orthogonal', renderorder: 'right-down', tiledversion: '1.11.0', type: 'map', version: '1.10',
    width: W, height: H, tilewidth: 16, tileheight: 16, nextlayerid: 4, nextobjectid: objects.length + 1, tilesets: TILESETS,
    layers: [layer(1, 'ground', ground), layer(2, 'structures', structures), { id: 3, name: 'spots', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects }],
  };
}

const LOCATIONS = { 'worm-cave-1': { facing: 'n', rows: WARREN, spots: WARREN_SPOTS, stairs: WARREN_STAIRS } };
for (const [n, cfg] of Object.entries(FLOORS)) {
  const { rows, spots, stairs } = layOut(Number(n), cfg);
  const stairsHere = { ...stairs };
  if (cfg.lair) delete stairsHere['>'];
  LOCATIONS[`worm-cave-${n}`] = { facing: 'e', rows, spots, stairs: stairsHere };
}
// the stairs up on floor 2 lead back to the warren's stairs down, and so on — names must pair
const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--')).map((a) => `worm-cave-${a}`);
for (const [id, loc] of Object.entries(LOCATIONS)) {
  if (only.length && !only.includes(id)) continue;
  const file = `public/assets/maps/${id}.json`;
  if (existsSync(file) && !(force && only.includes(id))) {
    console.log(`skip ${file} (exists; use --force <floor number> to overwrite)`);
    continue;
  }
  writeFileSync(file, JSON.stringify(build(id, loc)) + '\n');
  console.log(`wrote ${file}`);
  if (process.env.SHOW) console.log(loc.rows.join('\n'));
}
