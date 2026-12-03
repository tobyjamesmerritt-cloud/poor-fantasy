/**
 * Party portraits in the HTML UI: crops one face out of a character's 4x4 portrait sheet
 * (content/portraits.ts says which cell). The sheets are loaded once at start-up so every
 * screen can ask for a face synchronously; crops are cached as small PNG data URLs.
 */
import { assets } from '../content/assets';
import type { SpriteCss } from './hud';
import { EXPRESSIONS, expressionCell, expressionOf, PORTRAIT_GRID } from '../content/portraits';

const sheets = new Map<string, HTMLImageElement>();
const crops = new Map<string, string>();

/** Load every portrait sheet in the manifest. A sheet that fails to load is simply skipped (callers fall back). */
export async function loadPortraitSheets(): Promise<void> {
  await Promise.all(
    Object.entries(assets.portraitSheets).map(
      ([id, s]) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => (sheets.set(id, img), resolve());
          img.onerror = () => resolve();
          img.src = `${import.meta.env.BASE_URL}${s.url}`;
        }),
    ),
  );
}

/** URL of expression `expression` of `sprite`'s portrait sheet, or undefined when it has none (older placeholder sprites). */
export function portraitUrl(sprite: string, expression: number): string | undefined {
  const key = `${sprite}#${expression}`;
  const cached = crops.get(key);
  if (cached) return cached;
  const img = sheets.get(sprite);
  if (!img || expression < 0 || expression >= EXPRESSIONS) return undefined;
  const cell = img.naturalWidth / PORTRAIT_GRID;
  const { col, row } = expressionCell(expression);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cell;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, col * cell, row * cell, cell, cell, 0, 0, cell, cell);
  const url = canvas.toDataURL('image/png');
  crops.set(key, url);
  return url;
}

/** A character's face as HUD thumbnail data (the HUD draws SpriteCss), or null when the character has no portrait sheet. */
export function faceCss(sheet: { sprite: string; expression?: number }): SpriteCss | null {
  const url = portraitOf(sheet);
  const img = sheets.get(sheet.sprite);
  return url && img ? { url, frameWidth: img.naturalWidth / PORTRAIT_GRID, col: 0, row: 0, sheetCols: 1, sheetRows: 1 } : null;
}

/** The face a character sheet shows (its chosen expression, else the top-right one). */
export const portraitOf = (sheet: { sprite: string; expression?: number }): string | undefined => portraitUrl(sheet.sprite, expressionOf(sheet));
