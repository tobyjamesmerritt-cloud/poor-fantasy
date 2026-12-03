import { describe, expect, it } from 'vitest';
import { assets } from '../src/content/assets';
import { checkSheet, PORTRAITS } from '../src/content/characters';
import { pregens } from '../src/content/characters';
import { DEFAULT_EXPRESSION, EXPRESSIONS, expressionCell, expressionOf, hasPortraits, portraitLabel } from '../src/content/portraits';

describe('party portraits: sprite + 4x4 expression sheet pairs', () => {
  it('the top-right face is the default and the 16 cells run row by row', () => {
    expect(DEFAULT_EXPRESSION).toBe(3);
    expect(expressionCell(0)).toEqual({ col: 0, row: 0 });
    expect(expressionCell(3)).toEqual({ col: 3, row: 0 });
    expect(expressionCell(4)).toEqual({ col: 0, row: 1 });
    expect(expressionCell(EXPRESSIONS - 1)).toEqual({ col: 3, row: 3 });
  });

  it('every sheet goes with a sprite of the same id, and every pair is offered by the party screen', () => {
    expect(PORTRAITS.length).toBeGreaterThanOrEqual(26);
    for (const id of Object.keys(assets.portraitSheets)) {
      expect(assets.images[id], `${id} has a sprite`).toBeDefined();
      expect(PORTRAITS).toContain(id);
    }
  });

  it('a sheet with no expression shows the default; bad expressions are refused', () => {
    expect(expressionOf({})).toBe(3);
    expect(expressionOf({ expression: 9 })).toBe(9);
    expect(expressionOf({ expression: 99 })).toBe(3);
    const s = { ...pregens[0] };
    expect(checkSheet({ ...s, expression: 15 })).toEqual([]);
    expect(checkSheet({ ...s, expression: 16 }).join()).toMatch(/Unknown expression/);
    expect(checkSheet({ ...s, expression: 1.5 }).join()).toMatch(/Unknown expression/);
  });

  it('the ready-made party uses the new pairs; the old placeholders have no portrait sheet', () => {
    for (const p of pregens) expect(hasPortraits(p.sprite), p.name).toBe(true);
    expect(hasPortraits('fighter')).toBe(false);
  });

  it('labels read well', () => {
    expect(portraitLabel('human-fighter-m')).toBe('Human fighter (m)');
    expect(portraitLabel('half-elf-bard-m')).toBe('Half-elf bard (m)');
    expect(portraitLabel('dragonborn-paladin')).toBe('Dragonborn paladin');
  });
});
