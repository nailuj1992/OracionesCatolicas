import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Transition } from './flow';
import { back, beadImage, closingIntentionKey, mysteryLocationKeys, next, startRosary, type RosaryState } from './rosary';

/** Walks `next` from the start until the flow exits; returns every visited state. */
function walkForward(start: RosaryState) {
  const states: RosaryState[] = [start];
  let t: Transition<RosaryState> = next(start);
  while (t.kind === 'step') {
    states.push(t.state);
    t = next(t.state);
    if (states.length > 500) throw new Error('rosary flow does not terminate');
  }
  return { states, exit: t.to };
}

const label = (s: RosaryState): string => {
  const st = s.step;
  if (st.screen === 'hailMary') return `hailMary(${st.mystery}:${st.counter.current})`;
  return 'mystery' in st ? `${st.screen}(${st.mystery})` : st.screen;
};

describe('rosary flow', () => {
  const { states, exit } = walkForward(startRosary('joyful'));
  const labels = states.map(label);

  it('opens with mysteries → begin → apostles creed → first mystery', () => {
    expect(labels.slice(0, 4)).toEqual(['mysteries', 'begin', 'apostlesCreed', 'currentMystery(0)']);
  });

  it('prays each decade as mystery, Our Father, 10 Hail Marys, Glory Be, Fatima', () => {
    for (let m = 0; m < 5; m++) {
      const at = labels.indexOf(`currentMystery(${m})`);
      expect(labels.slice(at, at + 14)).toEqual([
        `currentMystery(${m})`,
        `ourFather(${m})`,
        ...Array.from({ length: 10 }, (_, i) => `hailMary(${m}:${i + 1})`),
        `gloryBe(${m})`,
        `fatima(${m})`,
      ]);
    }
  });

  it('closes with the final part, 3 Hail Marys, Hail Holy Queen and the sign of the cross, then goes home', () => {
    expect(labels.slice(-7)).toEqual([
      'currentMystery(5)',
      'ourFather(5)',
      'hailMary(5:1)',
      'hailMary(5:2)',
      'hailMary(5:3)',
      'hailHolyQueen',
      'end',
    ]);
    expect(exit).toBe('home');
  });

  it('has 53 Hail Marys in total (5 × 10 + 3)', () => {
    expect(labels.filter((l) => l.startsWith('hailMary')).length).toBe(53);
  });

  it('back undoes every next, all the way to the rosary home', () => {
    for (let i = 1; i < states.length; i++) {
      const t = back(states[i]!);
      expect(t.kind === 'step' && t.state, `back from ${labels[i]}`).toEqual(states[i - 1]);
    }
    expect(back(states[0]!)).toEqual({ kind: 'exit', to: 'rosaryHome' });
  });

  it('keeps the selected mystery group through the whole flow', () => {
    expect(states.every((s) => s.group === 'joyful')).toBe(true);
  });

  it('maps every bead to an image that exists in the Android project', () => {
    const mipmap = fileURLToPath(new URL('../../../android/app/src/main/res/mipmap/', import.meta.url));
    const images = states.map((s) => beadImage(s.step)).filter((x): x is string => x !== null);
    expect(images).toContain('rosary_1_1');
    expect(images).toContain('rosary_5_11');
    expect(images).toContain('rosary_6_3');
    for (const img of new Set(images)) expect(existsSync(`${mipmap}${img}.png`), img).toBe(true);
  });

  it('shows faith / hope / charity intentions only on the 3 closing Hail Marys', () => {
    const keys = states.map((s) => closingIntentionKey(s.step)).filter(Boolean);
    expect(keys).toEqual(['txt_rosary_last_part_1', 'txt_rosary_last_part_2', 'txt_rosary_last_part_3']);
  });

  it('labels mysteries with ordinal + group keys, none for the closing part', () => {
    expect(mysteryLocationKeys('sorrowful', 2)).toEqual({ ordinalKey: 'txt_third', singularKey: 'txt_rosary_sorrowful_mystery_single' });
    expect(mysteryLocationKeys('sorrowful', 5)).toBeNull();
  });
});
