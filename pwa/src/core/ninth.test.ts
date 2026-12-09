import { describe, expect, it } from 'vitest';
import type { Transition } from './flow';
import { back, next, startNinth, type NinthState } from './ninth';

function walkForward(start: NinthState) {
  const states: NinthState[] = [start];
  let t: Transition<NinthState> = next(start);
  while (t.kind === 'step') {
    states.push(t.state);
    t = next(t.state);
    if (states.length > 500) throw new Error('novena flow does not terminate');
  }
  return { states, exit: t.to };
}

const label = (s: NinthState): string => ('counter' in s.step ? `${s.step.screen}:${s.step.counter.current}` : s.step.screen);

describe('novena flow', () => {
  const { states, exit } = walkForward(startNinth(3));
  const labels = states.map(label);

  it('follows the Android screen order with 3 Glory Be, 9 Hail Marys and 13 joys', () => {
    expect(labels).toEqual([
      'begin',
      'initialPrayer',
      'gloryBe:1', 'gloryBe:2', 'gloryBe:3',
      'consideration',
      'paragraph',
      'virginMary',
      ...Array.from({ length: 9 }, (_, i) => `hailMary:${i + 1}`),
      'saintJoseph',
      'ourFather',
      ...Array.from({ length: 13 }, (_, i) => `joys:${i}`),
      'childJesus',
      'end',
    ]);
    expect(exit).toBe('home');
  });

  it('back undoes every next, all the way to the novena home', () => {
    for (let i = 1; i < states.length; i++) {
      const t = back(states[i]!);
      expect(t.kind === 'step' && t.state, `back from ${labels[i]}`).toEqual(states[i - 1]);
    }
    expect(back(states[0]!)).toEqual({ kind: 'exit', to: 'ninthHome' });
  });

  it('keeps the selected day through the whole flow', () => {
    expect(states.every((s) => s.day === 3)).toBe(true);
  });

  it('rejects days outside 0..8', () => {
    expect(() => startNinth(-1)).toThrow(RangeError);
    expect(() => startNinth(9)).toThrow(RangeError);
    expect(() => startNinth(1.5)).toThrow(RangeError);
  });
});
