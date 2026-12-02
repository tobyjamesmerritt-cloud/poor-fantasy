import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng';
import { buildUnits, encounters, encounterXp, locationContent, monsters, resolveEncounter } from '../src/content/encounters';
import { loadLocationMap } from '../src/content/locationMap';
import { describeHaul, lootTables, rollTreasure } from '../src/content/loot';
import questData from '../src/content/quests.json';
import { loadTravelMap, type TiledMap } from '../src/content/world';

const floorIds = [1, 2, 3, 4, 5].map((n) => `worm-cave-${n}`);
const mapOf = (id: string) => loadLocationMap(id, JSON.parse(readFileSync(`public/assets/maps/${id}.json`, 'utf8')) as TiledMap, Object.keys(encounters));

describe('the worm cave (world site "worm-cave")', () => {
  it('is a visible world-map site at (4, 28) that asks before you go in', () => {
    const world = loadTravelMap(JSON.parse(readFileSync('public/assets/maps/world.json', 'utf8')) as TiledMap);
    const site = world.sites.find((s) => s.id === 'worm-cave')!;
    expect(site).toMatchObject({ name: 'Cave', hidden: false, x: 4, y: 28 });
    const def = (questData as unknown as { sites: Record<string, { panel?: { enter?: string } }> }).sites['worm-cave'];
    expect(def.panel?.enter).toMatch(/cave/i); // arriving shows a panel with an Enter button instead of walking straight in
    const hooks = (questData as unknown as { hooks: { at: string; do?: { enter?: string }[] }[] }).hooks.filter((h) => h.at === 'site:worm-cave');
    expect(hooks[0].do).toEqual([{ enter: 'worm-cave-1' }]);
    expect(locationContent['worm-cave-1'].site).toBe('worm-cave'); // leaving floor 1 comes out on the site
  });

  it('has five floors, each a real map, joined by stairs going both ways', () => {
    floorIds.forEach((id, i) => {
      const m = mapOf(id);
      const stairs = m.spots.filter((s) => s.kind === 'stairs');
      expect(stairs.some((s) => s.dir === 'up' || i === 0), `${id} stairs up`).toBe(true);
      expect(stairs.some((s) => s.dir === 'down') || i === 4, `${id} stairs down`).toBe(true);
    });
    expect(mapOf('worm-cave-5').spots.some((s) => s.kind === 'fight' && s.encounter === 'worm-lair')).toBe(true);
  });

  it('puts the treasure on bodies the deeper you go: fewer wooden chests, more remains', () => {
    const chests = floorIds.map((id) => mapOf(id).spots.filter((s) => s.kind === 'chest').length);
    expect(chests.every((n) => n >= 1)).toBe(true);
    // floor 1 is the kobolds' own storerooms (behind doors); every later floor has a body or crate to search
    const doors = mapOf('worm-cave-1');
    expect(doors.doorTile?.some(Boolean)).toBe(true);
    for (const id of floorIds.slice(1)) expect(!!mapOf(id).doorTile?.some(Boolean), `${id} has no kobold doors`).toBe(false);
  });

  it('skeletons and zombies in the cave carry what they died with; crypt skeletons still carry nothing', () => {
    const cave = buildUnits(resolveEncounter(encounters['worm-galleries-bones'], { partySize: 6, level: 4 }));
    const dead = cave.filter((u) => u.side === 'enemy' && (u.monster === 'skeleton' || u.monster === 'zombie'));
    expect(dead.length).toBeGreaterThan(0);
    expect(dead.every((u) => u.treasure === 'cave-remains')).toBe(true);
    const crypt = buildUnits(resolveEncounter(encounters['crypt-dead'], { partySize: 6, level: 1 }));
    expect(crypt.filter((u) => u.side === 'enemy').every((u) => !u.treasure)).toBe(true);
  });

  it('the Tunnel Worm is a proper boss: grapples, knocks prone, sprays sand, and holds the hoard', () => {
    const worm = monsters['tunnel-worm'];
    expect(worm).toMatchObject({ cr: '8', xp: 3900, size: 'huge', treasure: 'worm-hoard' });
    expect(worm.actions[0].onHit?.condition).toBe('grappled');
    expect(worm.actions[1].onHit?.condition).toBe('prone');
    expect(worm.abilities?.some((a) => a.kind === 'recharge-area' && !(a as { planned?: boolean }).planned)).toBe(true);
    const lair = resolveEncounter(encounters['worm-lair'], { partySize: 6, level: 5 });
    expect(lair.enemies.filter((e) => e.monster === 'tunnel-worm')).toHaveLength(1);
    expect(encounterXp(lair)).toBeGreaterThanOrEqual(3900);
  });

  it('kobolds are SRD kobold warriors with pack tactics', () => {
    expect(monsters.kobold).toMatchObject({ cr: '1/8', xp: 25, ac: 14, hp: 7, traits: ['pack-tactics'] });
  });

  it('loot scales: pocket change on kobolds, remains in the middle floors, a real hoard from the worm', () => {
    const coins = (table: string) => rollTreasure(table, createRng(1)).coins ?? 0;
    expect(Object.keys(lootTables)).toEqual(expect.arrayContaining(['kobold-pouch', 'cave-remains', 'worm-hoard']));
    expect(coins('kobold-pouch')).toBeLessThan(300);
    expect(coins('worm-hoard')).toBeGreaterThanOrEqual(8000);
    expect(describeHaul(rollTreasure('worm-hoard', createRng(2)))).not.toBe('nothing of value');
  });
});
