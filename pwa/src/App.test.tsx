// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import en from './i18n/en.json';
import es from './i18n/es.json';

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('app navigation', () => {
  it('opens a simple prayer from home and returns with Previous', () => {
    render(<App />);
    expect(heading()).toBe(en.title_welcome);

    click(new RegExp(en.title_simple_prayers));
    expect(heading()).toBe(en.title_simple_prayers);

    click(new RegExp(en.title_our_father));
    expect(heading()).toBe(en.title_our_father);
    expect(screen.getByText(/Our Father, who art in heaven/)).toBeTruthy();

    click(en.txt_prev);
    return waitFor(() => expect(heading()).toBe(en.title_simple_prayers));
  });

  it('restores the current screen from history state after a reload', () => {
    const { unmount } = render(<App />);
    click(new RegExp(en.title_special_prayers));
    click(new RegExp(en.title_rosary));
    expect(heading()).toBe(en.title_rosary);
    unmount();

    render(<App />);
    expect(heading()).toBe(en.title_rosary);
  });

  it('switches language in Settings and applies it everywhere', () => {
    render(<App />);
    click(en.title_settings);
    fireEvent.click(screen.getByLabelText(en.settings_language_values[2]!));
    expect(heading()).toBe(es.title_settings);
    expect(document.documentElement.lang).toBe('es');
    expect(localStorage.getItem('pref_key_language')).toBe('es');
  });
});

describe('rosary', () => {
  it('prays a full chosen rosary to the end and lands on Home', () => {
    render(<App initial={{ name: 'rosaryHome' }} />);
    fireEvent.click(screen.getByLabelText(en.title_rosary_joyful_with_days));
    click(new RegExp(en.txt_begin));
    expect(heading()).toBe(en.title_rosary_joyful);

    click(new RegExp(en.txt_pray)); // → sign of the cross + offering
    click(new RegExp(en.txt_next)); // → apostles' creed
    click(new RegExp(en.txt_next)); // → first mystery
    expect(heading()).toBe(en.txt_rosary_current_mystery.replace('{0}', `${en.txt_first} ${en.txt_rosary_joyful_mystery_single}`));

    click(new RegExp(en.txt_next)); // our father
    click(new RegExp(en.txt_next)); // hail mary 1
    expect(screen.getByText('1 of 10')).toBeTruthy();

    let guard = 0;
    while (!screen.queryByRole('button', { name: new RegExp(en.txt_end) })) {
      click(new RegExp(en.txt_next));
      if (++guard > 200) throw new Error('never reached the end screen');
    }
    expect(heading()).toBe(en.title_sign_cross);
    click(new RegExp(en.txt_end));
    expect(heading()).toBe(en.title_welcome);
  });

  it('auto-selects the mysteries of the day when none is chosen', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10)); // Thursday → Luminous
    render(<App initial={{ name: 'rosaryHome' }} />);
    click(new RegExp(en.txt_begin));
    expect(heading()).toBe(en.title_rosary_luminous);
  });

  it('asks before leaving a prayer in progress', () => {
    render(<App initial={{ name: 'rosaryHome' }} />);
    click(new RegExp(en.txt_begin));
    click(en.title_home);
    expect(screen.getByText(en.txt_close_dialog)).toBeTruthy();

    click(en.txt_no_choice);
    expect(screen.queryByText(en.txt_close_dialog)).toBeNull();
    expect(heading()).not.toBe(en.title_welcome);

    click(en.title_home);
    click(en.txt_yes_choice);
    expect(heading()).toBe(en.title_welcome);
  });
});

describe('novena', () => {
  it('explains that it is not Christmas time when no day is chosen outside Dec 16–24', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 6, 1));
    render(<App initial={{ name: 'ninthHome' }} />);
    click(new RegExp(en.txt_begin));
    expect(screen.getByRole('status').textContent).toBe(en.txt_ninth_today_not_suitable);
    expect(heading()).toBe(en.title_ninth);
  });

  it('starts the day that matches the date during the novena and counts the joys', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 18)); // day 3
    render(<App initial={{ name: 'ninthHome' }} />);
    click(new RegExp(en.txt_begin));
    expect(screen.getByText(en.title_ninth_day_3)).toBeTruthy();

    let guard = 0;
    while (heading() !== en.title_ninth_joys) {
      click(new RegExp(en.txt_next));
      if (++guard > 50) throw new Error('never reached the joys');
    }
    expect(screen.getByText('1 of 13')).toBeTruthy();
    expect(document.querySelector('.joy-answer')?.textContent).toBe(en.txt_ninth_joy_answer);
  });

  it('browser back steps back through the counted prayers', async () => {
    render(<App initial={{ name: 'ninth', state: { day: 0, step: { screen: 'initialPrayer' } } }} />);
    click(new RegExp(en.txt_next));
    click(new RegExp(en.txt_next));
    expect(screen.getByText('2 of 3')).toBeTruthy();

    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 20));
    });
    await waitFor(() => expect(screen.getByText('1 of 3')).toBeTruthy());
  });
});

describe('install hint', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

  it('shows the iOS instructions on Home only, and remembers when closed', () => {
    const ua = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
    const { unmount } = render(<App />);
    expect(screen.getByText(/Add to Home Screen/)).toBeTruthy();

    click(new RegExp(en.title_simple_prayers));
    expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
    unmount();

    window.history.replaceState(null, '', '/');
    render(<App />);
    click('Close');
    expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
    expect(localStorage.getItem('pwa_install_dismissed')).toBe('1');
    ua.mockRestore();
  });
});

describe('daily reminder setting', () => {
  it('is hidden in the browser (only the native app can schedule notifications)', () => {
    render(<App initial={{ name: 'settings' }} />);
    expect(screen.queryByText(/Remind me to pray/)).toBeNull();
  });
});

describe('privacy policy', () => {
  it('is linked from Settings, opening the section in the current language', () => {
    render(<App initial={{ name: 'settings' }} />);
    const link = screen.getByRole('link', { name: 'Privacy policy' });
    expect(link.getAttribute('href')).toMatch(/privacy\.html#en$/);

    fireEvent.click(screen.getByLabelText(en.settings_language_values[2]!));
    expect(screen.getByRole('link', { name: 'Política de privacidad' }).getAttribute('href')).toMatch(/privacy\.html$/);
  });
});
