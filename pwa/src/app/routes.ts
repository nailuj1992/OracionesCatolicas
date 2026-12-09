/**
 * App routes — one per Android Activity group. Flow routes carry the full flow state,
 * so a history entry is enough to restore the exact screen (and counter) on back/refresh.
 */
import type { PrayerId } from '../core/content';
import type { NinthState } from '../core/ninth';
import type { RosaryState } from '../core/rosary';
import type { ExitTarget } from '../core/flow';

export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'specialPrayers' }
  | { name: 'simplePrayers' }
  | { name: 'prayer'; id: PrayerId }
  | { name: 'rosaryHome' }
  | { name: 'rosary'; state: RosaryState }
  | { name: 'ninthHome' }
  | { name: 'ninth'; state: NinthState };

export const HOME: Route = { name: 'home' };

/** Where "previous" leads from a menu-type screen (Android backAction targets). */
export function parentOf(route: Route): Route | null {
  switch (route.name) {
    case 'home':
      return null;
    case 'settings':
    case 'specialPrayers':
    case 'simplePrayers':
      return HOME;
    case 'prayer':
      return { name: 'simplePrayers' };
    case 'rosaryHome':
    case 'ninthHome':
      return { name: 'specialPrayers' };
    case 'rosary':
    case 'ninth':
      return null; // flows compute their own back step
  }
}

export function exitRoute(to: ExitTarget): Route {
  return { name: to };
}

/** Is this a guided prayer in progress (leaving it loses the place)? */
export const isFlow = (route: Route): boolean => route.name === 'rosary' || route.name === 'ninth';

/** Structural equality for plain route data. */
export function sameRoute(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => sameRoute((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}
