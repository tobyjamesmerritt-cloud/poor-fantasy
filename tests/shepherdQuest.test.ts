import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pregens } from '../src/content/characters';
import { encounters, monsters } from '../src/content/encounters';
import { lootTables } from '../src/content/loot';
import { questContext, questData } from '../src/content/quests';
import { loadTravelMap, type TiledMap } from '../src/content/world';
import { createRng, type Rng } from '../src/engine/rng';
import { newGameState, type GameState } from '../src/engine/state';
import { choose, type ChoiceResult, hooksAt, openTalk, questStage, type Request, run, type Talk, visibleChoices } from '../src/rules/quests';

const ctx = (rng: Rng = createRng(1)) => questContext(rng);
const fresh = (): GameState => ({ ...newGameState(1), roster: pregens.map((p) => ({ ...p })) });
const talk = (g: GameState, id: string): Talk => openTalk(g, id, ctx())!.talk;
const roller = { name: 'Test', bonus: 0 };
/** Pick a choice by text; `d20` scripts the die for a skill check (a bonus of 0, so the total is the die). */
function pick(g: GameState, t: Talk, text: string, d20?: number): ChoiceResult {
  const c = visibleChoices(g, questData, t).find((x) => x.text.includes(text));
  if (!c) throw new Error(`no choice "${text}" in ${t.dialog}/${t.node}: ${visibleChoices(g, questData, t).map((x) => x.text)}`);
  const rng = d20 === undefined ? createRng(1) : ({ int: () => d20 } as unknown as Rng);
  return choose(g, t, c.index, ctx(rng), roller);
}
/** Pretend the fight a request asked for was won; returns the fight's id. */
function win(g: GameState, reqs: Request[]): string {
  const f = reqs.find((r) => r.kind === 'fight');
  if (!f || f.kind !== 'fight') throw new Error('no fight requested');
  run(g, f.onWin, ctx());
  return f.encounter;
}
const stage = (g: GameState) => questStage(g, 'worgs');
const accept = (g: GameState) => pick(g, talk(g, 'shepherd'), "We'll find what");
/** Wynn's job taken and the pasture read: the quest as the den finds it. */
const atTheDen = (): GameState => {
  const g = fresh();
  accept(g);
  pick(g, talk(g, 'pasture'), 'Read the tracks', 15);
  return g;
};

describe("the shepherd's dog (Fenwick, DND-96)", () => {
  it('starts at the Drowned Rat inn with Wynn Hartley; the quest hands over her winter mutton', () => {
    const g = fresh();
    expect(hooksAt(g, questData, 'fenwick/The Drowned Rat').map((h) => h.dialog)).toEqual(['shepherd']);
    expect(stage(g)).toBe('none');
    accept(g);
    expect(stage(g)).toBe('asked');
    expect(g.flags['found:pasture']).toBe(true);
    expect(g.inventory['misc:mutton']).toBe(1);
  });

  it('asking about the pay first leads to the same job, and the mutton is given only once', () => {
    const g = fresh();
    const t = pick(g, talk(g, 'shepherd'), 'What can you pay?').next!;
    pick(g, t, 'take the job');
    expect(g.inventory['misc:mutton']).toBe(1);
    expect(stage(g)).toBe('asked');
    expect(visibleChoices(g, questData, talk(g, 'shepherd'))).toHaveLength(0); // from now on she just waits for news
    expect(g.inventory['misc:mutton']).toBe(1);
  });

  it("Old Mira's lore is on offer only while the hunt is on, and makes the parley easier", () => {
    const g = fresh();
    expect(hooksAt(g, questData, "fenwick/Old Mira's House")).toHaveLength(0);
    accept(g);
    expect(hooksAt(g, questData, "fenwick/Old Mira's House").map((h) => h.dialog)).toEqual(['mira-howls']);
    pick(g, talk(g, 'mira-howls'), 'Thank you');
    expect(g.flags['worgs:lore']).toBe(true);
    // her lore drops the parley from DC 12 to DC 9: a roll of 10 only works with it
    const parley = (lore: boolean) => {
      const h = atTheDen();
      if (lore) h.flags['worgs:lore'] = true;
      return pick(h, talk(h, 'worg-den'), 'Lay the mutton', 10).next!.node;
    };
    expect(parley(true)).toBe('parley-ok');
    expect(parley(false)).toBe('parley-fail');
  });

  it('reading the pasture tracks (Wisdom DC 12) reveals the den; a bad read is an ambush with the same trail after', () => {
    const good = fresh();
    accept(good);
    expect(pick(good, talk(good, 'pasture'), 'Read the tracks', 15).next!.node).toBe('read');
    expect(stage(good)).toBe('tracks');
    expect(good.flags['found:worg-den']).toBe(true);

    const bad = fresh();
    accept(bad);
    const miss = pick(bad, talk(bad, 'pasture'), 'Read the tracks', 2).next!;
    expect(miss.node).toBe('misread');
    expect(stage(bad)).toBe('asked'); // the pack must be beaten first
    const r = pick(bad, miss, 'Brace yourselves');
    expect(win(bad, r.requests)).toBe('worg-hunt');
    expect(stage(bad)).toBe('tracks');
    expect(bad.flags['found:worg-den']).toBe(true);
  });

  it('or wait for dusk by the gate and meet the pack head on', () => {
    const g = fresh();
    accept(g);
    const r = pick(g, talk(g, 'pasture'), 'Wait for dusk');
    expect(win(g, r.requests)).toBe('worg-hunt');
    expect(stage(g)).toBe('tracks');
  });

  it('the parley path: mutton and a good roll send the pack away, Biscuit comes home, Wynn pays 100 gp', () => {
    const g = atTheDen();
    const t = pick(g, talk(g, 'worg-den'), 'Lay the mutton', 15).next!;
    expect(t.node).toBe('parley-ok');
    expect(g.inventory['misc:mutton'] ?? 0).toBe(0);
    expect(g.flags['worgs:driven']).toBe(true);
    // back in the den the dog is waiting; there are no whelps to take, the pack took them
    const dog = talk(g, 'worg-den');
    expect(dog.node).toBe('biscuit-driven');
    expect(visibleChoices(g, questData, dog).map((c) => c.text)).toEqual(['Cut him loose and carry him home.']);
    pick(g, dog, 'Cut him loose');
    expect(stage(g)).toBe('cleared');
    const before = g.coins;
    expect(talk(g, 'shepherd').node).toBe('paid-driven');
    expect(g.coins - before).toBe(10000);
    expect(stage(g)).toBe('done');
    expect(talk(g, 'shepherd').node).toBe('after');
  });

  it('standing your ground (Intimidation DC 16) can also drive them off, but a bad roll is a fight', () => {
    const g = atTheDen();
    expect(pick(g, talk(g, 'worg-den'), 'Stand your ground', 18).next!.node).toBe('driven-off');
    expect(g.flags['worgs:driven']).toBe(true);
    const h = atTheDen();
    const t = pick(h, talk(h, 'worg-den'), 'Stand your ground', 4).next!;
    expect(t.node).toBe('parley-fail');
    expect(win(h, pick(h, t, 'Fight!').requests)).toBe('worg-sentries');
    expect(h.flags['worgs:sentries-down']).toBe(true);
  });

  it('the fight path: sentries, then the alpha, then the whelp choice, then Wynn pays 150 gp and keeps the whelp', () => {
    const g = atTheDen();
    expect(win(g, pick(g, talk(g, 'worg-den'), 'Attack the sentries').requests)).toBe('worg-sentries');
    const lair = talk(g, 'worg-den');
    expect(lair.node).toBe('lair'); // the alpha steps out alone
    expect(win(g, pick(g, lair, 'Fight the alpha').requests)).toBe('worg-alpha');
    expect(g.flags['worgs:slain']).toBe(true);
    const dog = talk(g, 'worg-den');
    expect(dog.node).toBe('biscuit-slain');
    expect(visibleChoices(g, questData, dog)).toHaveLength(2); // leave the whelps, or take the smallest
    pick(g, dog, 'take the smallest whelp');
    expect(g.flags['worgs:whelp']).toBe(true);
    expect(stage(g)).toBe('cleared');
    const before = g.coins;
    expect(talk(g, 'shepherd').node).toBe('paid-slain');
    expect(g.coins - before).toBe(15000);
    expect(talk(g, 'shepherd').node).toBe('after-whelp');
  });

  it('sneaking into the cave (Dexterity DC 13) means facing the alpha alone', () => {
    const g = atTheDen();
    const t = pick(g, talk(g, 'worg-den'), 'Creep up the scree', 15).next!;
    expect(t.node).toBe('sneak');
    expect(win(g, pick(g, t, 'Strike while it sleeps').requests)).toBe('worg-alpha');
    expect(g.flags['worgs:slain']).toBe(true);
  });

  it('a truce offered to the alpha in its lair is a harder roll (DC 14); failing it means the fight', () => {
    const g = atTheDen();
    win(g, pick(g, talk(g, 'worg-den'), 'Attack the sentries').requests);
    const lair = talk(g, 'worg-den');
    expect(pick(g, lair, 'Offer the mutton', 3).next!.node).toBe('alpha');
    const h = atTheDen();
    win(h, pick(h, talk(h, 'worg-den'), 'Attack the sentries').requests);
    expect(pick(h, talk(h, 'worg-den'), 'Offer the mutton', 16).next!.node).toBe('parley-ok');
  });

  it('the pasture and the den are hidden world sites near Fenwick, and the den is open only while the trail is warm', () => {
    const world = loadTravelMap(JSON.parse(readFileSync('public/assets/maps/world.json', 'utf8')) as TiledMap);
    const pasture = world.sites.find((s) => s.id === 'pasture')!;
    const den = world.sites.find((s) => s.id === 'worg-den')!;
    expect(pasture).toMatchObject({ hidden: true, x: 29, y: 9 });
    expect(den).toMatchObject({ hidden: true, x: 36, y: 17 });
    const g = fresh();
    expect(hooksAt(g, questData, 'site:worg-den')).toHaveLength(0);
    expect(hooksAt(g, questData, 'site:pasture')).toHaveLength(0);
    accept(g);
    expect(hooksAt(g, questData, 'site:pasture')).toHaveLength(1);
    expect(hooksAt(g, questData, 'site:worg-den')).toHaveLength(0); // not until the tracks are read
    pick(g, talk(g, 'pasture'), 'Read the tracks', 15);
    expect(hooksAt(g, questData, 'site:worg-den')).toHaveLength(1);
  });

  it('the Worg Alpha is a boss that knocks you prone and keeps a hoard; the fights exist', () => {
    expect(monsters['worg-alpha']).toMatchObject({ cr: '3', xp: 700, size: 'large', treasure: 'worg-hoard' });
    expect(monsters['worg-alpha'].actions[0].onHit?.condition).toBe('prone');
    expect(lootTables['worg-hoard'].always).toEqual([{ item: 'table:magic-low' }]);
    for (const id of ['worg-hunt', 'worg-sentries', 'worg-alpha']) expect(encounters[id], id).toBeDefined();
  });
});
