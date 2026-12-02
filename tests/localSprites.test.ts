import { describe, expect, it } from 'vitest';
import type { AssetManifest } from '../src/content/assets';
import { applyLocalSprites } from '../src/game/localSprites';

const manifest = (): AssetManifest =>
  ({ sheets: {}, sprites: { ranger: { sheet: 'dungeon', frame: 88 } }, images: { 'wall-stone': { url: 'assets/w.png' } }, pictures: {} }) as unknown as AssetManifest;

describe('local sprite overrides (DND-79)', () => {
  it('a local file replaces a known sprite id as a single image', () => {
    const m = manifest();
    expect(applyLocalSprites({ '/local/sprites/ranger.png': '/local/sprites/ranger.png' }, m)).toEqual(['ranger']);
    expect(m.images.ranger).toEqual({ url: '/local/sprites/ranger.png' });
  });
  it('unknown ids are ignored, and no files means no change', () => {
    const m = manifest();
    expect(applyLocalSprites({ '/local/sprites/nobody.png': 'x' }, m)).toEqual([]);
    expect(applyLocalSprites({}, m)).toEqual([]);
    expect(Object.keys(m.images)).toEqual(['wall-stone']);
  });
});
