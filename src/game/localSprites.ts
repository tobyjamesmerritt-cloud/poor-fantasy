/**
 * Local-only sprite overrides (DND-79). A PNG named `<sprite id>.png` in the git-ignored
 * `local/sprites/` folder replaces that sprite on this PC only, so a new figure can be judged
 * in the game without committing it (art whose licence is unconfirmed, or a quick test).
 * Delete the file to switch back. The public build has no `local/` folder, so nothing
 * changes there. Applied once in main.ts, before any scene loads its art.
 */
import { assets, type AssetManifest } from '../content/assets';

const LOCAL = import.meta.glob('/local/sprites/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Point each known sprite id with a local file at that file (as a single image). Returns the ids overridden; unknown ids are ignored. */
export function applyLocalSprites(files: Record<string, string> = LOCAL, m: AssetManifest = assets): string[] {
  const ids: string[] = [];
  for (const [path, url] of Object.entries(files)) {
    const id = path.replace(/^.*\/|\.png$/g, '');
    if (!(id in m.images) && !(id in m.sprites)) continue;
    m.images[id] = { url };
    ids.push(id);
  }
  return ids;
}
