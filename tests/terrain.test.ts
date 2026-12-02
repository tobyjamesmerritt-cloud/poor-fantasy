import { describe, expect, it } from 'vitest';
import { buildTerrain, buildUnits, encounters, resolveEncounter } from '../src/content/encounters';
import { createRng } from '../src/engine/rng';
import { activeUnit, isBlocked, planMoveTo, reachableSquares, runEnemyTurn, startCombat, step } from '../src/rules/combat';
import { allConnected, blocksMove, expandFeatures, generateTerrain, TERRAIN_BLOCKS, TERRAIN_THEMES, type TerrainCell } from '../src/rules/terrain';
import { makeUnit } from './helpers';

const tree = (x: number, y: number): TerrainCell => ({ x, y, kind: 'tree' });

describe('terrain data', () => {
  it('trees, rocks and water block; scenery and bridges do not', () => {
    expect(TERRAIN_BLOCKS).toMatchObject({ tree: true, rock: true, water: true, deadtree: true, stump: false, bush: false, log: false, bridge: false, 'bridge-v': false, wall: true, pillar: true, altar: true, rubble: false });
    const cells: TerrainCell[] = [tree(2, 3), { x: 4, y: 4, kind: 'stump' }];
    expect(blocksMove(cells, 2, 3)).toBe(true);
    expect(blocksMove(cells, 4, 4)).toBe(false);
    expect(blocksMove(cells, 0, 0)).toBe(false);
    expect(blocksMove(undefined, 0, 0)).toBe(false);
  });

  it('expands authored blocks, lets a later feature replace an earlier one, and drops cells off the board', () => {
    const cells = expandFeatures(
      [
        { kind: 'water', x: 2, y: -1, w: 2, h: 5 }, // a river reaching into the padding
        { kind: 'bridge', x: 2, y: 1, w: 2, h: 1 },
      ],
      6,
      3,
    );
    const at = (x: number, y: number) => cells.find((c) => c.x === x && c.y === y)?.kind;
    expect(cells).toHaveLength(2 * 3); // rows -1 and 3 are off the 6x3 board
    expect(at(2, 0)).toBe('water');
    expect(at(3, 1)).toBe('bridge'); // laid over the river
    expect(at(2, -1)).toBeUndefined();
  });

  it('allConnected sees a wall of trees cutting the board in two, and a gap fixing it', () => {
    const wall = new Set<number>();
    const key = (x: number, y: number) => (y + 1000) * 4096 + (x + 1000);
    for (let y = 0; y < 5; y++) wall.add(key(2, y));
    expect(allConnected(5, 5, wall, [{ x: 0, y: 0 }, { x: 4, y: 4 }])).toBe(false);
    wall.delete(key(2, 2));
    expect(allConnected(5, 5, wall, [{ x: 0, y: 0 }, { x: 4, y: 4 }])).toBe(true);
  });
});

describe('terrain in the combat rules', () => {
  const units = [makeUnit({ id: 'a', side: 'party', x: 1, y: 2, initBonus: 99 }), makeUnit({ id: 'z', side: 'enemy', x: 5, y: 2, initBonus: -99, hp: 50 })];

  it('refuses to start a unit on a tree', () => {
    expect(() => startCombat(createRng(1), 8, 5, units, undefined, 0, {}, {}, [tree(1, 2)])).toThrow(/impassable/);
  });

  it('cannot step into a tree, and reachable squares and click-paths go around it', () => {
    const s = startCombat(createRng(1), 8, 5, units, undefined, 0, {}, {}, [tree(2, 2)]);
    expect(isBlocked(s, 2, 2)).toBe(true);
    expect(step(s, createRng(2), 'e')).toBe(false);
    expect(s.movesLeft).toBe(6);
    expect(reachableSquares(s).some((q) => q.x === 2 && q.y === 2)).toBe(false);
    expect(planMoveTo(s, 2, 2)).toBeNull();
    const path = planMoveTo(s, 3, 2)!; // straight line is blocked: 2 diagonal steps around it
    expect(path).toHaveLength(2);
  });

  it('a wall of trees with one gap forces the long way, and enemies find it', () => {
    const wall = [0, 1, 3, 4].map((y) => tree(3, y)); // gap at (3,2)
    const s = startCombat(createRng(1), 8, 5, units, undefined, 0, {}, {}, wall);
    const path = planMoveTo(s, 4, 2)!;
    expect(path).not.toBeNull();
    expect(path).toHaveLength(3); // (2,2) → (3,2) → (4,2)
    // end the party's turn; the enemy walks toward them through the gap rather than stopping at the trees
    s.turnIndex = s.order.indexOf('z');
    s.movesLeft = 6;
    runEnemyTurn(s, createRng(3));
    const z = s.units.find((u) => u.id === 'z')!;
    expect(z.x).toBeLessThan(5);
    expect(isBlocked(s, z.x, z.y)).toBe(false);
  });

  it('state without terrain behaves as open ground', () => {
    const s = startCombat(createRng(1), 8, 5, units);
    expect(s.terrain).toBeUndefined();
    expect(step(s, createRng(2), 'e')).toBe(true);
  });
});

describe('terrain generator', () => {
  const starts = [{ x: 2, y: 3 }, { x: 2, y: 5 }, { x: 15, y: 5 }];
  const gen = (seed: number, fixed: TerrainCell[] = []) => generateTerrain(createRng(seed), 'wilderness', 16, 11, starts, fixed);

  it('is the same field for the same seed, a different one for another', () => {
    expect(gen(7)).toEqual(gen(7));
    expect(gen(7)).not.toEqual(gen(8));
  });

  it('scatters a believable amount, with every kind of scenery turning up across seeds', () => {
    const kinds = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const cells = gen(seed);
      expect(cells.length).toBeGreaterThan(8);
      expect(cells.length).toBeLessThan(16 * 11 * 0.4);
      cells.forEach((c) => kinds.add(c.kind));
    }
    expect([...kinds].sort()).toEqual(['bush', 'deadtree', 'log', 'rock', 'stump', 'tree']);
  });

  it('never covers a start square or leaves one walled in, and keeps the edge open to flee through', () => {
    for (let seed = 0; seed < 200; seed++) {
      const cells = gen(seed);
      const blocked = new Set(cells.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => (c.y + 1000) * 4096 + (c.x + 1000)));
      expect(allConnected(16, 11, blocked, starts)).toBe(true);
      for (const p of starts) expect(cells.some((c) => c.x === p.x && c.y === p.y)).toBe(false);
      for (const c of cells) if (TERRAIN_BLOCKS[c.kind]) expect(c.x > 0 && c.y > 0 && c.x < 15 && c.y < 10).toBe(true);
      expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(cells.length); // one thing per square
    }
  });

  it('works around authored terrain instead of overwriting it', () => {
    const river: TerrainCell[] = Array.from({ length: 11 }, (_, y) => ({ x: 8, y, kind: y === 5 ? 'bridge' : 'water' }));
    for (let seed = 0; seed < 50; seed++) {
      const cells = gen(seed, river);
      expect(cells.filter((c) => c.x === 8)).toHaveLength(11);
      expect(cells.find((c) => c.x === 8 && c.y === 5)?.kind).toBe('bridge');
      const blocked = new Set(cells.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => (c.y + 1000) * 4096 + (c.x + 1000)));
      expect(allConnected(16, 11, blocked, starts)).toBe(true); // still crossable at the bridge
    }
  });
});

describe('every generator theme', () => {
  const starts = [{ x: 2, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 4 }, { x: 13, y: 4 }];
  const signature: Record<string, string[]> = {
    wilderness: ['tree', 'rock'],
    cave: ['rock', 'rubble'],
    ruins: ['wall', 'pillar', 'rubble'],
    crypt: ['tombstone', 'sarcophagus', 'pillar'],
    camp: ['tent', 'campfire', 'fence'],
  };

  it.each(TERRAIN_THEMES)('%s: deterministic, starts open and connected, edge never blocked, its own scenery turns up', (theme) => {
    const kinds = new Set<string>();
    expect(generateTerrain(createRng(3), theme, 16, 11, starts)).toEqual(generateTerrain(createRng(3), theme, 16, 11, starts));
    for (let seed = 0; seed < 120; seed++) {
      const cells = generateTerrain(createRng(seed), theme, 16, 11, starts);
      const blocked = new Set(cells.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => (c.y + 1000) * 4096 + (c.x + 1000)));
      expect(allConnected(16, 11, blocked, starts), `${theme} seed ${seed}`).toBe(true);
      for (const p of starts) expect(cells.some((c) => c.x === p.x && c.y === p.y)).toBe(false);
      for (const c of cells) {
        if (TERRAIN_BLOCKS[c.kind]) expect(c.x > 0 && c.y > 0 && c.x < 15 && c.y < 10).toBe(true);
        kinds.add(c.kind);
      }
      expect(cells.length).toBeLessThan(16 * 11 * 0.45);
    }
    for (const k of signature[theme]) expect(kinds.has(k), `${theme} should make ${k}`).toBe(true);
  });
});

describe('encounters with terrain', () => {
  it('pads the board and shifts everything to match, once', () => {
    const wild = resolveEncounter(encounters['wild-rats']);
    expect(encounters['wild-rats'].terrain?.pad).toEqual({ x: 2, y: 1 });
    expect([wild.width, wild.height]).toEqual([16, 11]);
    expect(wild.partyStart[0]).toEqual({ x: encounters['wild-rats'].partyStart[0].x + 2, y: encounters['wild-rats'].partyStart[0].y + 1 });
    expect(wild.terrain?.pad).toBeUndefined();
    expect(resolveEncounter(wild)).toMatchObject({ width: 16, height: 11 }); // resolving again does not pad again
  });

  it('every encounter with terrain starts everyone on open, connected ground, for every party size', () => {
    const withTerrain = Object.values(encounters).filter((e) => e.terrain);
    expect(withTerrain.map((e) => e.id)).toEqual(expect.arrayContaining(['wild-rats', 'troll-bridge', 'troll-rats', 'cave-rats', 'shrine-nave', 'shrine-crypt', 'crypt-dead', 'ruins-crawlers', 'old-shack']));
    for (const e of withTerrain) {
      for (const partySize of [1, 3, 6]) {
        const def = resolveEncounter(e, { partySize, level: 3 });
        const units = buildUnits(def); // throws if anyone stands on an authored tree or river
        for (let seed = 0; seed < 25; seed++) {
          const cells = buildTerrain(def, units, createRng(seed));
          const blocked = new Set(cells.filter((c) => TERRAIN_BLOCKS[c.kind]).map((c) => (c.y + 1000) * 4096 + (c.x + 1000)));
          expect(allConnected(def.width, def.height, blocked, units), `${e.id} party ${partySize} seed ${seed}`).toBe(true);
          expect(cells.some((c) => TERRAIN_BLOCKS[c.kind] && units.some((u) => u.x === c.x && u.y === c.y))).toBe(false);
        }
      }
    }
  });

  it('the troll bridge is a river with a bridge: the party starts on one bank and the troll on the other', () => {
    const def = resolveEncounter(encounters['troll-bridge'], { partySize: 6, level: 3 });
    const units = buildUnits(def);
    const cells = buildTerrain(def, units, createRng(1));
    const water = cells.filter((c) => c.kind === 'water');
    expect(water.length).toBeGreaterThanOrEqual(2 * 9); // a river across the whole field
    expect(cells.filter((c) => c.kind === 'bridge').length).toBe(4);
    const riverX = Math.min(...water.map((c) => c.x));
    const troll = units.find((u) => u.monster === 'troll')!;
    expect(troll.x).toBeGreaterThan(riverX);
    expect(units.filter((u) => u.side === 'party').every((u) => u.x < riverX)).toBe(true);
    // and the fight works: a blocked square really is blocked
    const state = startCombat(createRng(1), def.width, def.height, units, undefined, 0, {}, {}, cells);
    expect(isBlocked(state, water[0].x, water[0].y)).toBe(true);
    expect(activeUnit(state)).toBeDefined();
  });

  it('rejects authored terrain under a unit and unknown kinds', () => {
    const base = resolveEncounter(encounters['troll-bridge']);
    const p = base.partyStart[0];
    expect(() => buildUnits({ ...base, terrain: { features: [{ kind: 'rock', x: p.x, y: p.y }] } })).toThrow(/impassable/);
    expect(() => buildUnits({ ...base, terrain: { features: [{ kind: 'lava' as never, x: 0, y: 0 }] } })).toThrow(/unknown terrain/);
  });
});
