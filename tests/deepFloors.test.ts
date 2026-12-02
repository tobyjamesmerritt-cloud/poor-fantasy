import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildUnits, encounters, locationContent, monsters, resolveEncounter } from '../src/content/encounters';
import { loadLocationMap } from '../src/content/locationMap';
import { lootTables } from '../src/content/loot';
import { treasure } from '../src/content/treasure';
import type { TiledMap } from '../src/content/world';

const mapOf = (id: string) => loadLocationMap(id, JSON.parse(readFileSync(`public/assets/maps/${id}.json`, 'utf8')) as TiledMap, Object.keys(encounters));

/** The two starter dungeons go four floors deep (DND-96): each floor's stairs down meet the next floor's stairs up. */
const dungeons = [
  { name: 'Hollow Cave', floors: ['hollow-cave', 'hollow-cave-depths', 'hollow-cave-3', 'hollow-cave-4'], boss: 'hollow-owlbear' },
  { name: 'Old Keep', floors: ['old-keep', 'old-keep-cellars', 'old-keep-3', 'old-keep-4'], boss: 'keep-warden' },
];

describe.each(dungeons)('$name, four floors deep', ({ floors, boss }) => {
  it('joins each floor to the next by stairs going both ways', () => {
    floors.forEach((id, i) => {
      const m = mapOf(id);
      const stairs = m.spots.filter((s) => s.kind === 'stairs');
      if (i > 0) {
        const upStairs = stairs.find((s) => s.dir === 'up')!;
        expect(upStairs, `${id} stairs up`).toBeDefined();
        expect(upStairs.to).toBe(floors[i - 1]);
        expect(mapOf(floors[i - 1]).spots.find((s) => s.id === upStairs.link && s.dir === 'down'), `${id} links to a stairs down above`).toBeDefined();
      }
      if (i < floors.length - 1) {
        const downStairs = stairs.find((s) => s.dir === 'down')!;
        expect(downStairs, `${id} stairs down`).toBeDefined();
        expect(downStairs.to).toBe(floors[i + 1]);
        expect(mapOf(floors[i + 1]).spots.find((s) => s.id === downStairs.link && s.dir === 'up'), `${id} links to a stairs up below`).toBeDefined();
      } else expect(stairs.some((s) => s.dir === 'down'), `${id} is the bottom`).toBe(false);
    });
  });

  it('puts the boss fight on the bottom floor, with at least one chest on every new floor', () => {
    const bottom = mapOf(floors[floors.length - 1]);
    expect(bottom.spots.some((s) => s.kind === 'fight' && s.encounter === boss)).toBe(true);
    for (const id of floors.slice(2)) {
      expect(mapOf(id).spots.some((s) => s.kind === 'chest'), `${id} chest`).toBe(true);
      expect(mapOf(id).spots.some((s) => s.kind === 'fight'), `${id} fight`).toBe(true);
    }
  });

  it('the new floors are location content that come out on the dungeon\'s own entrance', () => {
    for (const id of floors.slice(2)) expect(locationContent[id].parent?.location).toBe(floors[0]);
  });
});

describe('the bosses', () => {
  it('the owlbear tears things apart twice a turn, and its den pays a hoard when the fight is won', () => {
    expect(monsters.owlbear).toMatchObject({ cr: '3', xp: 700, size: 'large' });
    expect(monsters.owlbear.actions[0].multi).toBe(2);
    expect(treasure['hollow-cave-4:owlbear-den'].table).toBe('owlbear-den');
    expect(lootTables['owlbear-den']).toBeDefined();
    const den = resolveEncounter(encounters['hollow-owlbear'], { partySize: 6, level: 3 });
    expect(den.enemies.filter((e) => e.monster === 'owlbear').length).toBeGreaterThanOrEqual(1);
  });

  it('the Warden is a wight that guards its crypt with armour and ghouls, and holds the vault key hoard', () => {
    expect(monsters.wight).toMatchObject({ cr: '3', type: 'undead', treasure: 'warden-vault' });
    const fight = buildUnits(resolveEncounter(encounters['keep-warden'], { partySize: 6, level: 3 }));
    const foes = fight.filter((u) => u.side === 'enemy');
    expect(foes.some((u) => u.monster === 'wight' && u.treasure === 'warden-vault')).toBe(true);
    expect(foes.some((u) => u.monster === 'animated-armor')).toBe(true);
  });
});
