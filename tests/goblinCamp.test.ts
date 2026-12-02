import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng';
import { buildTerrain, buildUnits, encounters, locationContent, monsters, resolveEncounter } from '../src/content/encounters';
import { loadLocationMap } from '../src/content/locationMap';
import questData from '../src/content/quests.json';
import { loadTravelMap, type TiledMap } from '../src/content/world';
import { TERRAIN_BLOCKS, TERRAIN_KINDS } from '../src/rules/terrain';

describe('the goblin camp (world site "goblin-camp")', () => {
  it('is a visible world-map site at (12, 24) with an enter panel and a one-floor camp', () => {
    const world = loadTravelMap(JSON.parse(readFileSync('public/assets/maps/world.json', 'utf8')) as TiledMap);
    expect(world.sites.find((s) => s.id === 'goblin-camp')).toMatchObject({ name: 'Goblin Camp', hidden: false, x: 12, y: 24 });
    const q = questData as unknown as { sites: Record<string, { panel?: { enter?: string } }>; hooks: { at: string; do?: { enter?: string }[] }[] };
    expect(q.sites['goblin-camp'].panel?.enter).toBeTruthy();
    expect(q.hooks.find((h) => h.at === 'site:goblin-camp')?.do).toEqual([{ enter: 'goblin-camp' }]);
    expect(locationContent['goblin-camp']).toMatchObject({ style: 'town', site: 'goblin-camp' });
    const m = loadLocationMap('goblin-camp', JSON.parse(readFileSync('public/assets/maps/goblin-camp.json', 'utf8')) as TiledMap, Object.keys(encounters));
    expect(m.spots.filter((s) => s.kind === 'fight').map((s) => s.encounter).sort()).toEqual(['goblin-camp-chief', 'goblin-camp-main', 'goblin-camp-sentries']);
    expect(m.spots.filter((s) => s.kind === 'chest')).toHaveLength(3);
  });

  it('camp terrain blocks movement and the generator lays tents and fires', () => {
    for (const k of ['tent', 'campfire', 'fence'] as const) {
      expect(TERRAIN_KINDS).toContain(k);
      expect(TERRAIN_BLOCKS[k]).toBe(true);
    }
    const def = resolveEncounter(encounters['goblin-camp-main'], { partySize: 6, level: 1 });
    const units = buildUnits(def);
    const cells = buildTerrain(def, units, createRng(5));
    expect(cells.some((c) => c.kind === 'tent')).toBe(true);
    expect(cells.some((c) => c.kind === 'campfire')).toBe(true);
  });

  it('the chieftain is a bugbear with goblins and hobgoblins behind him, and they carry pouches', () => {
    const chief = resolveEncounter(encounters['goblin-camp-chief'], { partySize: 6, level: 2 });
    expect(chief.enemies[0].monster).toBe('bugbear-warrior');
    expect(chief.enemies.slice(1).every((e) => ['goblin-warrior', 'hobgoblin-warrior'].includes(e.monster))).toBe(true);
    expect(monsters['goblin-warrior'].treasure).toBe('goblin-pouch');
  });
});
