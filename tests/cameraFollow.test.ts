import { describe, expect, it } from 'vitest';
import { followTarget } from '../src/game/cameraFollow';
import { commandForKey } from '../src/game/input/keyboard';

const view = { x: 640, y: 640, width: 768, height: 576 }; // 12x9 squares of 64 px, scrolled into a big board
const TILE = 64;

describe('combat camera follow', () => {
  it('always recentres on a new turn, even if the unit is already in view', () => {
    const unit = { x: view.x + 100, y: view.y + 100 };
    expect(followTarget(view, unit, TILE, true)).toEqual({ x: unit.x - 384, y: unit.y - 288 });
  });

  it('stays put while the unit walks well inside the view (dead-zone)', () => {
    expect(followTarget(view, { x: view.x + 384, y: view.y + 288 }, TILE, false)).toBeNull();
    expect(followTarget(view, { x: view.x + 2 * TILE, y: view.y + 2 * TILE }, TILE, false)).toBeNull();
  });

  it('recentres once a walking unit nears the view edge', () => {
    const unit = { x: view.x + view.width - TILE, y: view.y + 288 }; // one square from the right edge
    expect(followTarget(view, unit, TILE, false)).toEqual({ x: unit.x - 384, y: unit.y - 288 });
  });
});

describe('scroll keys', () => {
  it('Shift+arrow scrolls, plain arrow still moves, V recentres', () => {
    expect(commandForKey('ArrowUp', true)).toMatchObject({ type: 'scrollView', dy: -2 });
    expect(commandForKey('ArrowUp')).toEqual({ type: 'move', dir: 'n' });
    expect(commandForKey('KeyV')).toEqual({ type: 'centerView' });
  });
});
