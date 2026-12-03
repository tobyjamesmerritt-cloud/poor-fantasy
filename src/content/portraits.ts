/**
 * Party portraits: each playable look is a PAIR — a 64 px sprite and a 4x4 sheet of 16 portraits (expressions)
 * of the same character — registered under one id in assets.json (`images` + `portraitSheets`).
 * A character sheet keeps the pair id in `sprite` and the chosen face in `expression`.
 * Pure data and maths; the canvas cropping lives in ui/portraits.ts.
 */
import { assets } from './assets';

export const PORTRAIT_GRID = 4;
export const EXPRESSIONS = PORTRAIT_GRID * PORTRAIT_GRID;
/** Top-right of the sheet: the face a newly chosen portrait starts on. */
export const DEFAULT_EXPRESSION = PORTRAIT_GRID - 1;

/** Row-major cell of expression `i` on the 4x4 sheet (0 = top-left, 3 = top-right, 15 = bottom-right). */
export function expressionCell(i: number): { col: number; row: number } {
  return { col: i % PORTRAIT_GRID, row: Math.floor(i / PORTRAIT_GRID) };
}

export const isExpression = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < EXPRESSIONS;

/** The face a sheet shows: its chosen expression, or the default when none was chosen (or it is out of range). */
export const expressionOf = (sheet: { expression?: number }): number => (isExpression(sheet.expression) ? sheet.expression : DEFAULT_EXPRESSION);

/** True when `sprite` has a portrait sheet (the older Kenney placeholders have none). */
export const hasPortraits = (sprite: string): boolean => sprite in assets.portraitSheets;

/** Every pair the party screen offers, grouped by species then class (ids are `<species>-<class>[-m|-f]`). */
export const PORTRAIT_PAIRS: readonly string[] = Object.keys(assets.portraitSheets).sort();

/** "half-elf-bard-m" → "Half-elf bard (m)": the picker's tooltip. */
export function portraitLabel(id: string): string {
  const m = /^(.*?)(?:-([mf]))?$/.exec(id)!;
  const words = m[1].split('-');
  // species may be two words ("half-elf", "half-orc"); the class is always the last word
  const cls = words.pop()!;
  const species = words.join('-');
  const text = `${species} ${cls}`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${m[2] ? ` (${m[2]})` : ''}`;
}
