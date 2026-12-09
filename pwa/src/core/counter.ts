/**
 * Bounded counter — port of Android `model/Counter` (+ HailMary, GloryBe, JoysForEveryday).
 *
 * Immutable: step functions return a new counter, or `null` when the step would leave
 * [min, max]. Android threw PrayersException there and the caller navigated to the
 * neighbouring screen instead; flows here do the same on `null`.
 */
export interface Counter {
  readonly current: number;
  readonly min: number;
  /** Inclusive. */
  readonly max: number;
}

export function createCounter(min: number, max: number, atEnd = false): Counter {
  if (max < min) throw new RangeError(`Counter max (${max}) < min (${min})`);
  return { min, max, current: atEnd ? max : min };
}

export function increment(c: Counter): Counter | null {
  return c.current >= c.max ? null : { ...c, current: c.current + 1 };
}

export function decrement(c: Counter): Counter | null {
  return c.current <= c.min ? null : { ...c, current: c.current - 1 };
}

/** Number of items the counter spans (`getTotal()` in Android for 1-based counters). */
export const total = (c: Counter): number => c.max - c.min + 1;

/** 1-based position, for "{0} of {1}" progress labels. */
export const position = (c: Counter): number => c.current - c.min + 1;

/** Counter sizes from Android `GeneralConstants` / `ETypeHailMary`. */
export const COUNTS = {
  HAIL_MARY_ROSARY_LONG: 10,
  HAIL_MARY_ROSARY_SHORT: 3,
  HAIL_MARY_NINTH: 9,
  GLORY_BE_NINTH: 3,
} as const;
