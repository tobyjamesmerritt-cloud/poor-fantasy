/**
 * Combat terrain: trees, rocks, water, bridges… on the combat grid (DND-79).
 * Pure: no Phaser, no DOM. Terrain is sparse data (one cell per feature) that
 * rides in CombatState; `blocksMove` is what the movement rules ask.
 *
 * Two ways to get a map: hand-authored `features` (a precise layout, e.g. the troll
 * bridge) and a seeded generator (`generateTerrain`, for random encounters). An
 * encounter can use both: authored features first, the generator fills in around them.
 */
import type { Rng } from '../engine/rng';

export type TerrainKind =
  | 'tree' | 'deadtree' | 'rock' | 'water' | 'stump' | 'bush' | 'log' | 'bridge' | 'bridge-v' // outdoors
  | 'wall' | 'pillar' | 'statue' | 'altar' | 'sarcophagus' | 'tombstone' | 'bookshelf' | 'barrel' | 'table' | 'rubble' // dungeons, ruins, halls
  | 'tent' | 'campfire' | 'fence'; // camps

export const TERRAIN_KINDS: readonly TerrainKind[] = [
  'tree', 'deadtree', 'rock', 'water', 'stump', 'bush', 'log', 'bridge', 'bridge-v',
  'wall', 'pillar', 'statue', 'altar', 'sarcophagus', 'tombstone', 'bookshelf', 'barrel', 'table', 'rubble',
  'tent', 'campfire', 'fence',
];

/** Whether a creature can enter the square. Bridges are floor laid over water; stumps, bushes, logs and rubble are scenery. */
export const TERRAIN_BLOCKS: Record<TerrainKind, boolean> = {
  tree: true,
  deadtree: true,
  rock: true,
  water: true,
  stump: false,
  bush: false,
  log: false,
  bridge: false,
  'bridge-v': false,
  wall: true,
  pillar: true,
  statue: true,
  altar: true,
  sarcophagus: true,
  tombstone: true,
  bookshelf: true,
  barrel: true,
  table: true,
  rubble: false,
  tent: true,
  campfire: true, // you can't walk through a fire
  fence: true,
};

export interface TerrainCell {
  x: number;
  y: number;
  kind: TerrainKind;
}

/** An authored feature: one square, or a w×h block. Coordinates may reach into the board's padding (see EncounterDef.terrain). */
export interface TerrainFeature {
  kind: TerrainKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export type TerrainTheme = 'wilderness' | 'cave' | 'ruins' | 'crypt' | 'camp';

export const TERRAIN_THEMES: readonly TerrainTheme[] = ['wilderness', 'cave', 'ruins', 'crypt', 'camp'];

// Blocking squares by terrain array, so the pathfinder's many lookups are O(1). Fights clone state, so key on the array.
const blockedCache = new WeakMap<readonly TerrainCell[], Set<number>>();

const cellKey = (x: number, y: number): number => (y + 1000) * 4096 + (x + 1000);

function blockedSet(cells: readonly TerrainCell[]): Set<number> {
  let set = blockedCache.get(cells);
  if (!set) {
    set = new Set(cells.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => cellKey(c.x, c.y)));
    blockedCache.set(cells, set);
  }
  return set;
}

/** True when terrain stops anyone standing on or walking into (x, y). */
export function blocksMove(cells: readonly TerrainCell[] | undefined, x: number, y: number): boolean {
  return !!cells?.length && blockedSet(cells).has(cellKey(x, y));
}

/**
 * Authored features → cells inside the board. A later feature replaces an earlier
 * one on the same square (so a bridge can be laid across a river), and anything
 * outside 0..width-1 × 0..height-1 is dropped.
 */
export function expandFeatures(features: readonly TerrainFeature[] | undefined, width: number, height: number): TerrainCell[] {
  const at = new Map<number, TerrainCell>();
  for (const f of features ?? []) {
    for (let y = f.y; y < f.y + (f.h ?? 1); y++) {
      for (let x = f.x; x < f.x + (f.w ?? 1); x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        at.set(cellKey(x, y), { x, y, kind: f.kind });
      }
    }
  }
  return [...at.values()];
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/** True when every one of `points` can walk (8-way, like the combat rules) to the first one. */
export function allConnected(width: number, height: number, blocked: ReadonlySet<number>, points: readonly { x: number; y: number }[]): boolean {
  if (points.length < 2) return true;
  const seen = new Set<number>([cellKey(points[0].x, points[0].y)]);
  const queue = [points[0]];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const [dx, dy] of NEIGHBOURS) {
      const x = p.x + dx;
      const y = p.y + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const k = cellKey(x, y);
      if (seen.has(k) || blocked.has(k)) continue;
      seen.add(k);
      queue.push({ x, y });
    }
  }
  return points.every((p) => seen.has(cellKey(p.x, p.y)));
}

/**
 * Scatter terrain on a width×height board for a theme. `keepClear` are the squares
 * units start on: they and the squares around them stay open, the outer ring is never
 * blocked (it is where the party flees), and a feature that would cut any start off
 * from the others is skipped. `fixed` are authored cells the generator works around.
 * All randomness comes from `rng`, so a seed lays out the same field every time.
 */
export function generateTerrain(
  rng: Rng,
  theme: TerrainTheme,
  width: number,
  height: number,
  keepClear: readonly { x: number; y: number }[],
  fixed: readonly TerrainCell[] = [],
): TerrainCell[] {
  const cells = new Map<number, TerrainCell>(fixed.map((c) => [cellKey(c.x, c.y), c]));
  const blocked = new Set<number>(fixed.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => cellKey(c.x, c.y)));
  const starts = new Set<number>();
  const open = new Set<number>(); // no blocking feature here: a start square and its neighbours
  for (const p of keepClear) {
    starts.add(cellKey(p.x, p.y));
    open.add(cellKey(p.x, p.y));
    for (const [dx, dy] of NEIGHBOURS) open.add(cellKey(p.x + dx, p.y + dy));
  }
  const area = width * height;
  const ring = (x: number, y: number) => x === 0 || y === 0 || x === width - 1 || y === height - 1;

  const put = (x: number, y: number, kind: TerrainKind): boolean => {
    const k = cellKey(x, y);
    if (x < 0 || y < 0 || x >= width || y >= height || cells.has(k) || starts.has(k)) return false;
    if (TERRAIN_BLOCKS[kind]) {
      if (open.has(k) || ring(x, y)) return false;
      blocked.add(k);
      if (!allConnected(width, height, blocked, keepClear)) {
        blocked.delete(k); // would wall someone in
        return false;
      }
    }
    cells.set(k, { x, y, kind });
    return true;
  };

  /** Loose single features: `count` of them, retrying a few times each so a crowded board still gets most. */
  const scatter = (count: number, kind: TerrainKind) => {
    for (let i = 0, placed = 0; i < count * 4 && placed < count; i++) {
      if (put(rng.int(0, width - 1), rng.int(0, height - 1), kind)) placed++;
    }
  };
  /** A clump around a random centre, thickest in the middle (copses, boulder fields). */
  const clumps = (count: number, kind: TerrainKind, maxReach: number) => {
    for (let c = 0; c < count; c++) {
      const cx = rng.int(0, width - 1);
      const cy = rng.int(0, height - 1);
      const reach = rng.int(1, maxReach);
      for (let y = cy - reach; y <= cy + reach; y++) {
        for (let x = cx - reach; x <= cx + reach; x++) {
          const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
          if (rng.next() < (d === 0 ? 0.95 : d === 1 ? 0.6 : 0.3)) put(x, y, kind);
        }
      }
    }
  };
  /** Broken walls: straight runs of 2-4 squares with the odd gap, as if the rest fell down. */
  const brokenWalls = (count: number, kind: TerrainKind = 'wall') => {
    for (let c = 0; c < count; c++) {
      const len = rng.int(2, 4);
      const horizontal = rng.next() < 0.5;
      const x0 = rng.int(0, width - 1);
      const y0 = rng.int(0, height - 1);
      for (let i = 0; i < len; i++) if (rng.next() < 0.85) put(x0 + (horizontal ? i : 0), y0 + (horizontal ? 0 : i), kind);
    }
  };

  switch (theme) {
    case 'wilderness':
      clumps(Math.max(1, Math.round(area / 80)), 'tree', 2); // copses
      scatter(Math.round(area / 60), 'rock');
      scatter(Math.round(area / 120), 'deadtree');
      scatter(Math.round(area / 100), 'stump');
      scatter(Math.round(area / 60), 'bush');
      scatter(Math.round(area / 120), 'log');
      break;
    case 'cave': // boulder fields and loose scree
      clumps(Math.max(2, Math.round(area / 45)), 'rock', 2);
      scatter(Math.round(area / 50), 'rock');
      scatter(Math.round(area / 22), 'rubble');
      break;
    case 'ruins': // fallen walls, a few standing pillars, rubble underfoot
      brokenWalls(Math.max(2, Math.round(area / 45)));
      scatter(Math.round(area / 55), 'pillar');
      scatter(Math.round(area / 90), 'barrel');
      scatter(Math.round(area / 160), 'statue');
      scatter(Math.round(area / 18), 'rubble');
      break;
    case 'crypt': // graves and sarcophagi among pillars
      scatter(Math.round(area / 22), 'tombstone');
      scatter(Math.round(area / 60), 'sarcophagus');
      scatter(Math.round(area / 55), 'pillar');
      brokenWalls(Math.max(1, Math.round(area / 90)));
      scatter(Math.round(area / 40), 'rubble');
      break;
    case 'camp': // tents and a fire or two among stumps, casks and bits of fence
      scatter(Math.max(2, Math.round(area / 45)), 'tent');
      scatter(Math.max(1, Math.round(area / 110)), 'campfire');
      brokenWalls(Math.max(1, Math.round(area / 80)), 'fence');
      scatter(Math.round(area / 90), 'barrel');
      clumps(Math.max(1, Math.round(area / 160)), 'tree', 1);
      scatter(Math.round(area / 100), 'stump');
      scatter(Math.round(area / 70), 'bush');
      break;
  }
  return [...cells.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}
