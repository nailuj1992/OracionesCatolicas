/**
 * Date-based auto-selection — ports `RosaryHomeActivity.nextAction` (no radio selected)
 * and `NinthHomeActivity.nextAction` (no radio selected).
 */
import { ninth, rosary, type MysteryGroupId } from './content';

/** Mystery group traditionally prayed on the given date's weekday. */
export function mysteryGroupForDate(date: Date): MysteryGroupId {
  const day = date.getDay();
  const group = rosary.groups.find((g) => g.daysOfWeek.includes(day));
  if (!group) throw new Error(`No mystery group for weekday ${day}`);
  return group.id;
}

/** 0-based novena day for the date (Dec 16 → 0 … Dec 24 → 8), or `null` outside the novena. */
export function ninthDayForDate(date: Date): number | null {
  const { month, firstDay } = ninth.calendar;
  if (date.getMonth() + 1 !== month) return null;
  const index = date.getDate() - firstDay;
  return index >= 0 && index < ninth.days.length ? index : null;
}
