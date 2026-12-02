import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pregens } from '../src/content/characters';
import { encounters, monsters, resolveEncounter, buildUnits } from '../src/content/encounters';
import { lootTables } from '../src/content/loot';
import { questContext, questData } from '../src/content/quests';
import { loadTravelMap, type TiledMap } from '../src/content/world';
import { createRng, type Rng } from '../src/engine/rng';
import { newGameState, type GameState } from '../src/engine/state';
import { choose, hooksAt, openTalk, type Request, run, type Talk, visibleChoices } from '../src/rules/quests';

const ctx = (rng: Rng = createRng(1)) => questContext(rng);
const fresh = (): GameState => ({ ...newGameState(1), roster: pregens.map((p) => ({ ...p })) });
const talk = (g: GameState): Talk => openTalk(g, 'statue-garden', ctx())!.talk;
const roller = { name: 'Test', bonus: 0 };
function pick(g: GameState, t: Talk, text: string, d20?: number) {
  const c = visibleChoices(g, questData, t).find((x) => x.text.includes(text));
  if (!c) throw new Error(`no choice "${text}" in ${t.node}`);
  const rng = d20 === undefined ? createRng(1) : ({ int: () => d20 } as unknown as Rng);
  return choose(g, t, c.index, ctx(rng), roller);
}
function win(g: GameState, reqs: Request[]): string {
  const f = reqs.find((r) => r.kind === 'fight');
  if (!f || f.kind !== 'fight') throw new Error('no fight requested');
  run(g, f.onWin, ctx());
  return f.encounter;
}

describe('the Statue Garden (basilisk set piece, DND-96)', () => {
  it('is a visible world site north-west of the Old Keep, open until the prisoners are freed', () => {
    const world = loadTravelMap(JSON.parse(readFileSync('public/assets/maps/world.json', 'utf8')) as TiledMap);
    const s = world.sites.find((x) => x.id === 'statue-garden')!;
    expect(s).toMatchObject({ x: 23, y: 22 });
    expect(s.hidden).toBeFalsy();
    const g = fresh();
    expect(hooksAt(g, questData, 'site:statue-garden')).toHaveLength(1);
    g.flags['basilisk:freed'] = true;
    expect(hooksAt(g, questData, 'site:statue-garden')).toHaveLength(0);
  });

  it('a good look (Wisdom DC 12) warns you and gives the statues as cover; a bad one is the open-ground ambush', () => {
    const g = fresh();
    expect(pick(g, talk(g), 'Study the statues', 15).next!.node).toBe('warned');
    const w = pick(g, pick(g, talk(g), 'Study the statues', 15).next!, 'Go in low');
    expect(win(g, w.requests)).toBe('statue-garden');
    const h = fresh();
    const u = pick(h, talk(h), 'Study the statues', 3).next!;
    expect(u.node).toBe('unwarned');
    expect(win(h, pick(h, u, 'Fight!').requests)).toBe('statue-garden-ambush');
    const k = fresh();
    expect(win(k, pick(k, talk(k), 'Walk straight in').requests)).toBe('statue-garden-ambush');
  });

  it('killing the basilisk frees the statues once: Brannoch pays 50 gp and a healing potion, then the garden is empty', () => {
    const g = fresh();
    win(g, pick(g, talk(g), 'Walk straight in').requests);
    expect(g.flags['basilisk:slain']).toBe(true);
    const before = g.coins;
    const t = talk(g);
    expect(t.node).toBe('freed');
    expect(g.coins - before).toBe(5000);
    expect(g.inventory['consumable:potion-of-healing']).toBeGreaterThanOrEqual(1);
    expect(talk(g).node).toBe('empty');
  });

  it('the basilisk fights give the party the cover, and its hoard has a guaranteed magic item', () => {
    expect(monsters.basilisk.treasure).toBe('basilisk-hoard');
    expect(lootTables['basilisk-hoard'].always).toEqual([{ item: 'table:magic-low' }]);
    for (const id of ['statue-garden', 'statue-garden-ambush']) {
      const r = resolveEncounter(encounters[id], { partySize: 6, level: 3 });
      expect(r.enemies.some((e) => e.monster === 'basilisk'), id).toBe(true);
      expect(encounters[id].terrain?.features?.some((f) => f.kind === 'statue'), id).toBe(true);
      expect(buildUnits(r).length).toBeGreaterThan(0);
    }
    // warned: the basilisk starts out of gaze range (> 6 squares); unwarned: it does not
    const dist = (id: string) => {
      const e = encounters[id];
      const b = e.scaling!.fixed![0];
      return Math.min(...e.partyStart.map((p) => Math.max(Math.abs(p.x - b.x), Math.abs(p.y - b.y))));
    };
    expect(dist('statue-garden')).toBeGreaterThan(6);
    expect(dist('statue-garden-ambush')).toBeLessThanOrEqual(6);
  });
});
