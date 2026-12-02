/**
 * Runtime-only debug switches (never saved, reset on reload). Pure data: scenes read them,
 * the debug commands in commands.ts flip them.
 */
export const debugFlags = {
  /** Fog of war hidden on the world map and in locations (F2 / console "fog toggle"). Exploration is still remembered. */
  fogOff: false,
};
