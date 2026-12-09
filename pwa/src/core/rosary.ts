/**
 * Rosary flow — ports `PrayerScreen` (ROSARY_*) and the overridden back/next actions of
 * `activity/rosary/*Activity`, plus the bead-image logic of `RosaryMapper`.
 *
 * Sequence (mystery index m = 0..4, then m = 5 for the closing part):
 *
 *   mysteries → begin → apostlesCreed → [ currentMystery(m) → ourFather(m) → hailMary(m) ×10
 *     → gloryBe(m) → fatima(m) ] ×5 → currentMystery(5) → ourFather(5) → hailMary(5) ×3
 *     → hailHolyQueen → end → (home)
 */
import { createCounter, decrement, increment, COUNTS, type Counter } from './counter';
import { MYSTERIES_PER_GROUP, type MysteryGroupId } from './content';
import { exit, step, type Transition } from './flow';

/** Mystery index for the closing part (faith/hope/charity Hail Marys). Android: MAX_MYSTERIES. */
export const CLOSING = MYSTERIES_PER_GROUP;

export type RosaryStep =
  | { screen: 'mysteries' }
  | { screen: 'begin' }
  | { screen: 'apostlesCreed' }
  | { screen: 'currentMystery'; mystery: number }
  | { screen: 'ourFather'; mystery: number }
  | { screen: 'hailMary'; mystery: number; counter: Counter }
  | { screen: 'gloryBe'; mystery: number }
  | { screen: 'fatima'; mystery: number }
  | { screen: 'hailHolyQueen' }
  | { screen: 'end' };

export type RosaryScreen = RosaryStep['screen'];

export interface RosaryState {
  group: MysteryGroupId;
  step: RosaryStep;
}

type T = Transition<RosaryState>;

export function startRosary(group: MysteryGroupId): RosaryState {
  return { group, step: { screen: 'mysteries' } };
}

/** 10 Hail Marys per decade; 3 in the closing part. Android: ETypeHailMary ROSARY_LONG / ROSARY_SHORT. */
export const isClosing = (mystery: number): boolean => mystery >= CLOSING;

function hailMaryStep(mystery: number, atEnd: boolean): RosaryStep {
  const count = isClosing(mystery) ? COUNTS.HAIL_MARY_ROSARY_SHORT : COUNTS.HAIL_MARY_ROSARY_LONG;
  return { screen: 'hailMary', mystery, counter: createCounter(1, count, atEnd) };
}

export function next(state: RosaryState): T {
  const go = (s: RosaryStep): T => step({ ...state, step: s });
  const s = state.step;
  switch (s.screen) {
    case 'mysteries':
      return go({ screen: 'begin' });
    case 'begin':
      return go({ screen: 'apostlesCreed' });
    case 'apostlesCreed':
      return go({ screen: 'currentMystery', mystery: 0 });
    case 'currentMystery':
      return go({ screen: 'ourFather', mystery: s.mystery });
    case 'ourFather':
      return go(hailMaryStep(s.mystery, false));
    case 'hailMary': {
      const counter = increment(s.counter);
      if (counter) return go({ ...s, counter });
      return go(isClosing(s.mystery) ? { screen: 'hailHolyQueen' } : { screen: 'gloryBe', mystery: s.mystery });
    }
    case 'gloryBe':
      return go({ screen: 'fatima', mystery: s.mystery });
    case 'fatima':
      return go({ screen: 'currentMystery', mystery: s.mystery + 1 });
    case 'hailHolyQueen':
      return go({ screen: 'end' });
    case 'end':
      return exit('home');
  }
}

export function back(state: RosaryState): T {
  const go = (s: RosaryStep): T => step({ ...state, step: s });
  const s = state.step;
  switch (s.screen) {
    case 'mysteries':
      return exit('rosaryHome');
    case 'begin':
      return go({ screen: 'mysteries' });
    case 'apostlesCreed':
      return go({ screen: 'begin' });
    case 'currentMystery':
      return go(s.mystery === 0 ? { screen: 'apostlesCreed' } : { screen: 'fatima', mystery: s.mystery - 1 });
    case 'ourFather':
      return go({ screen: 'currentMystery', mystery: s.mystery });
    case 'hailMary': {
      const counter = decrement(s.counter);
      return go(counter ? { ...s, counter } : { screen: 'ourFather', mystery: s.mystery });
    }
    case 'gloryBe':
      return go(hailMaryStep(s.mystery, true));
    case 'fatima':
      return go({ screen: 'gloryBe', mystery: s.mystery });
    case 'hailHolyQueen':
      return go(hailMaryStep(CLOSING, true));
    case 'end':
      return go({ screen: 'hailHolyQueen' });
  }
}

/** Mystery index the step belongs to, or `null` for steps outside the decades. */
export function mysteryOf(s: RosaryStep): number | null {
  return 'mystery' in s ? s.mystery : s.screen === 'hailHolyQueen' ? CLOSING : null;
}

/**
 * Name of the rosary-progress image for the step, matching Android mipmaps
 * (`rosary_{decade}_{bead}`, decade 6 = closing part). `null` when the screen shows none.
 * Port of RosaryMapper.getCurrentMystery{HailMary,GloryBe,OurFather}Img.
 */
export function beadImage(s: RosaryStep): string | null {
  switch (s.screen) {
    case 'ourFather':
      return isClosing(s.mystery) ? 'rosary_6_0' : 'rosary_empty';
    case 'hailMary': {
      const decade = isClosing(s.mystery) ? 6 : s.mystery + 1;
      return `rosary_${decade}_${s.counter.current}`;
    }
    case 'gloryBe':
      return isClosing(s.mystery) ? 'rosary_6_4' : `rosary_${s.mystery + 1}_11`;
    case 'hailHolyQueen':
      return 'rosary_6_4';
    default:
      return null;
  }
}

/** Extra line shown during the 3 closing Hail Marys (faith, hope, charity). */
export function closingIntentionKey(s: RosaryStep): string | null {
  return s.screen === 'hailMary' && isClosing(s.mystery) ? `txt_rosary_last_part_${s.counter.current}` : null;
}

const ORDINAL_KEYS = ['txt_first', 'txt_second', 'txt_third', 'txt_fourth', 'txt_fifth'] as const;

/**
 * i18n keys for "First Joyful Mystery"-style labels (RosaryMapper.getCurrentMysteryLocation):
 * render as `${t(ordinalKey)} ${t(singularKey)}`. `null` in the closing part.
 */
export function mysteryLocationKeys(group: MysteryGroupId, mystery: number): { ordinalKey: string; singularKey: string } | null {
  const ordinalKey = ORDINAL_KEYS[mystery];
  return ordinalKey ? { ordinalKey, singularKey: `txt_rosary_${group}_mystery_single` } : null;
}
