import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import es from '../i18n/es.json';
import { ninth, prayers, rosary } from './content';
import { createCounter, decrement, increment, position, total } from './counter';
import { createI18n, format, resolveLocale } from './i18n';
import { mysteryGroupForDate, ninthDayForDate } from './schedule';

describe('counter', () => {
  it('steps within bounds and returns null past them', () => {
    const c = createCounter(1, 3);
    expect(c.current).toBe(1);
    expect(decrement(c)).toBeNull();
    const c3 = increment(increment(c)!)!;
    expect(c3.current).toBe(3);
    expect(increment(c3)).toBeNull();
    expect(createCounter(1, 3, true).current).toBe(3);
  });

  it('reports total and 1-based position for 0- and 1-based counters', () => {
    expect(total(createCounter(1, 10))).toBe(10);
    expect(total(createCounter(0, 12))).toBe(13);
    expect(position(createCounter(0, 12))).toBe(1);
  });

  it('is immutable', () => {
    const c = createCounter(1, 3);
    increment(c);
    expect(c.current).toBe(1);
  });
});

describe('schedule', () => {
  // 2026-12-07 is a Monday.
  const day = (d: number) => new Date(2026, 11, d);

  it('picks the mystery group by weekday like RosaryHomeActivity', () => {
    const week = [7, 8, 9, 10, 11, 12, 13].map((d) => mysteryGroupForDate(day(d)));
    expect(week).toEqual(['joyful', 'sorrowful', 'glorious', 'luminous', 'sorrowful', 'joyful', 'glorious']);
  });

  it('maps December 16–24 to novena days 0–8 and anything else to null', () => {
    expect(ninthDayForDate(day(15))).toBeNull();
    expect(ninthDayForDate(day(16))).toBe(0);
    expect(ninthDayForDate(day(24))).toBe(8);
    expect(ninthDayForDate(day(25))).toBeNull();
    expect(ninthDayForDate(new Date(2026, 10, 20))).toBeNull();
  });
});

describe('i18n', () => {
  it('resolves supported locales from BCP 47 tags, defaulting to English', () => {
    expect(resolveLocale('es-CO')).toBe('es');
    expect(resolveLocale('en_US')).toBe('en');
    expect(resolveLocale('fr-FR')).toBe('en');
    expect(resolveLocale(undefined)).toBe('en');
  });

  it('formats positional placeholders', () => {
    expect(format('{0} of {1}', 2, 9)).toBe('2 of 9');
    expect(createI18n('es').t('txt_progress', 2, 9)).toBe('2 de 9');
  });

  it('returns the key for unknown entries and lists for string arrays', () => {
    const i18n = createI18n('en');
    expect(i18n.t('does_not_exist')).toBe('does_not_exist');
    expect(i18n.list('settings_language_values')).toHaveLength(3);
  });
});

describe('content integrity', () => {
  const keysIn = (node: unknown): string[] =>
    Array.isArray(node)
      ? node.flatMap(keysIn)
      : node && typeof node === 'object'
        ? Object.entries(node).flatMap(([k, v]) =>
            k.endsWith('Key') && typeof v === 'string' ? [v] : k.endsWith('Keys') && Array.isArray(v) ? (v as string[]) : keysIn(v),
          )
        : [];

  it('has 4 mystery groups of 5, covering every weekday exactly once', () => {
    expect(rosary.groups.map((g) => g.mysteries.length)).toEqual([5, 5, 5, 5]);
    expect(rosary.groups.flatMap((g) => g.daysOfWeek).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('has 9 novena days and 13 joys', () => {
    expect(ninth.days).toHaveLength(9);
    expect(ninth.joys.lineKeys).toHaveLength(13);
  });

  it('references only keys that exist in both languages', () => {
    const keys = keysIn([rosary, ninth, prayers]);
    expect(keys.length).toBeGreaterThan(100);
    for (const k of keys) {
      expect(en, k).toHaveProperty([k]);
      expect(es, k).toHaveProperty([k]);
    }
  });
});
