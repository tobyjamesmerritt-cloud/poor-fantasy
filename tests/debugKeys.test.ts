import { afterEach, describe, expect, it, vi } from 'vitest';
import { commandForKey } from '../src/game/input/keyboard';

describe('debug keys', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('F2 toggles the fog everywhere', () => {
    expect(commandForKey('F2')).toEqual({ type: 'toggleFog' });
  });

  it('M moves to the cursor, but only on the world map', () => {
    vi.stubGlobal('document', { querySelector: () => null, body: { dataset: { mode: 'world' } } });
    expect(commandForKey('KeyM')).toEqual({ type: 'teleportToCursor' });
    vi.stubGlobal('document', { querySelector: () => null, body: { dataset: { mode: 'combat' } } });
    expect(commandForKey('KeyM')).toBeUndefined();
  });
});
