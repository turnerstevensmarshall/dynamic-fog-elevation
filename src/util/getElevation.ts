export const MAX_ELEVATION = 99;

/**
 * Normalize a stored height into the Dynamic Fog engine's zIndex.
 * Lights are only shadowed by walls at their height or higher, so heights are
 * whole levels starting at 0. Missing or invalid values use level 0, which
 * matches the engine default for walls and lights.
 */
export function getElevation(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(Math.max(Math.round(value), 0), MAX_ELEVATION);
}
