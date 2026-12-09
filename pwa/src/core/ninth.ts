/**
 * Christmas Novena flow — ports `PrayerScreen` (NINTH_*) and the overridden back/next
 * actions of `activity/ninth/*Activity`.
 *
 *   begin → initialPrayer → gloryBe ×3 → consideration → paragraph → virginMary
 *     → hailMary ×9 → saintJoseph → ourFather → joys ×13 → childJesus → end → (home)
 */
import { createCounter, decrement, increment, COUNTS, type Counter } from './counter';
import { ninth } from './content';
import { exit, step, type Transition } from './flow';

export type NinthStep =
  | { screen: 'begin' }
  | { screen: 'initialPrayer' }
  | { screen: 'gloryBe'; counter: Counter }
  | { screen: 'consideration' }
  | { screen: 'paragraph' }
  | { screen: 'virginMary' }
  | { screen: 'hailMary'; counter: Counter }
  | { screen: 'saintJoseph' }
  | { screen: 'ourFather' }
  /** `counter.current` is the 0-based index into `ninth.joys.lineKeys`. */
  | { screen: 'joys'; counter: Counter }
  | { screen: 'childJesus' }
  | { screen: 'end' };

export type NinthScreen = NinthStep['screen'];

export interface NinthState {
  /** 0-based novena day (0 = December 16). */
  day: number;
  step: NinthStep;
}

type T = Transition<NinthState>;

export function startNinth(day: number): NinthState {
  if (!Number.isInteger(day) || day < 0 || day >= ninth.days.length) {
    throw new RangeError(`Novena day out of range: ${day}`);
  }
  return { day, step: { screen: 'begin' } };
}

const gloryBe = (atEnd: boolean): NinthStep => ({ screen: 'gloryBe', counter: createCounter(1, COUNTS.GLORY_BE_NINTH, atEnd) });
const hailMary = (atEnd: boolean): NinthStep => ({ screen: 'hailMary', counter: createCounter(1, COUNTS.HAIL_MARY_NINTH, atEnd) });
const joys = (atEnd: boolean): NinthStep => ({ screen: 'joys', counter: createCounter(0, ninth.joys.lineKeys.length - 1, atEnd) });

export function next(state: NinthState): T {
  const go = (s: NinthStep): T => step({ ...state, step: s });
  const s = state.step;
  switch (s.screen) {
    case 'begin':
      return go({ screen: 'initialPrayer' });
    case 'initialPrayer':
      return go(gloryBe(false));
    case 'gloryBe': {
      const counter = increment(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'consideration' });
    }
    case 'consideration':
      return go({ screen: 'paragraph' });
    case 'paragraph':
      return go({ screen: 'virginMary' });
    case 'virginMary':
      return go(hailMary(false));
    case 'hailMary': {
      const counter = increment(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'saintJoseph' });
    }
    case 'saintJoseph':
      return go({ screen: 'ourFather' });
    case 'ourFather':
      return go(joys(false));
    case 'joys': {
      const counter = increment(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'childJesus' });
    }
    case 'childJesus':
      return go({ screen: 'end' });
    case 'end':
      return exit('home');
  }
}

export function back(state: NinthState): T {
  const go = (s: NinthStep): T => step({ ...state, step: s });
  const s = state.step;
  switch (s.screen) {
    case 'begin':
      return exit('ninthHome');
    case 'initialPrayer':
      return go({ screen: 'begin' });
    case 'gloryBe': {
      const counter = decrement(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'initialPrayer' });
    }
    case 'consideration':
      return go(gloryBe(true));
    case 'paragraph':
      return go({ screen: 'consideration' });
    case 'virginMary':
      return go({ screen: 'paragraph' });
    case 'hailMary': {
      const counter = decrement(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'virginMary' });
    }
    case 'saintJoseph':
      return go(hailMary(true));
    case 'ourFather':
      return go({ screen: 'saintJoseph' });
    case 'joys': {
      const counter = decrement(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'ourFather' });
    }
    case 'childJesus':
      return go(joys(true));
    case 'end':
      return go({ screen: 'childJesus' });
  }
}
