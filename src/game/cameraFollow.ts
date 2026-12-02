/** Where the combat camera should scroll to so the active unit stays in view (pure: no Phaser). */
export interface ViewRect {
  x: number; // left edge of what the camera shows, in world pixels
  y: number;
  width: number;
  height: number;
}

/**
 * The scroll position (top-left of the view) to move to, or null to stay put.
 * `unit` is the active unit's centre in world pixels; `tile` is the square size.
 *
 * A new turn always recentres on the unit, so the player sees who is acting (as the
 * original did). While the unit walks it is a dead-zone: nothing moves until the unit
 * comes within `margin` squares of the view's edge, so the picture doesn't lurch on
 * every step.
 */
export function followTarget(view: ViewRect, unit: { x: number; y: number }, tile: number, newTurn: boolean, margin = 1.5): { x: number; y: number } | null {
  const centred = { x: unit.x - view.width / 2, y: unit.y - view.height / 2 };
  if (newTurn) return centred;
  const m = margin * tile;
  const inside = unit.x >= view.x + m && unit.x <= view.x + view.width - m && unit.y >= view.y + m && unit.y <= view.y + view.height - m;
  return inside ? null : centred;
}
