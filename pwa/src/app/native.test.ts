import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ value: false }));
const ln = vi.hoisted(() => ({
  cancel: vi.fn(async () => {}),
  checkPermissions: vi.fn(async () => ({ display: 'prompt' })),
  requestPermissions: vi.fn(async () => ({ display: 'granted' })),
  schedule: vi.fn(async () => ({ notifications: [] })),
}));
const haptics = vi.hoisted(() => ({ impact: vi.fn(async () => {}) }));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }));
vi.mock('@capacitor/haptics', () => ({ Haptics: haptics, ImpactStyle: { Light: 'LIGHT' } }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: ln }));

const { tick } = await import('./native');
const { applyReminder, buildReminder, loadReminder, parseTimeValue, saveReminder, toTimeValue, DEFAULT_REMINDER } = await import('./reminder');

const text = { title: 'Oraciones', body: 'Pray' };

beforeEach(() => {
  native.value = false;
  vi.clearAllMocks();
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    clear: () => store.clear(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('haptics', () => {
  it('uses the native Taptic Engine inside the app', () => {
    native.value = true;
    tick();
    expect(haptics.impact).toHaveBeenCalledWith({ style: 'LIGHT' });
  });

  it('falls back to navigator.vibrate on the web', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    tick();
    expect(vibrate).toHaveBeenCalledWith(8);
    expect(haptics.impact).not.toHaveBeenCalled();
  });
});

describe('reminder preferences', () => {
  it('round-trips through storage and rejects bad values', () => {
    expect(loadReminder()).toEqual(DEFAULT_REMINDER);
    saveReminder({ enabled: true, hour: 6, minute: 30 });
    expect(loadReminder()).toEqual({ enabled: true, hour: 6, minute: 30 });
    localStorage.setItem('pref_reminder', JSON.stringify({ enabled: true, hour: 99, minute: -1 }));
    expect(loadReminder()).toEqual({ enabled: true, hour: 20, minute: 0 });
  });

  it('converts to and from <input type="time"> values', () => {
    expect(toTimeValue({ enabled: true, hour: 7, minute: 5 })).toBe('07:05');
    expect(parseTimeValue('21:45')).toEqual({ hour: 21, minute: 45 });
    expect(parseTimeValue('21:45:30')).toEqual({ hour: 21, minute: 45 });
    expect(parseTimeValue('25:00')).toBeNull();
    expect(parseTimeValue('')).toBeNull();
  });

  it('builds a notification that repeats every day at the chosen time', () => {
    expect(buildReminder({ enabled: true, hour: 6, minute: 30 }, text)).toEqual({
      id: 1,
      title: 'Oraciones',
      body: 'Pray',
      schedule: { on: { hour: 6, minute: 30 }, allowWhileIdle: true },
    });
  });
});

describe('applyReminder', () => {
  it('does nothing on the web', async () => {
    expect(await applyReminder({ enabled: true, hour: 8, minute: 0 }, text)).toBe('unsupported');
    expect(ln.schedule).not.toHaveBeenCalled();
  });

  it('asks permission, then replaces any previous reminder', async () => {
    native.value = true;
    expect(await applyReminder({ enabled: true, hour: 8, minute: 0 }, text)).toBe('scheduled');
    expect(ln.requestPermissions).toHaveBeenCalled();
    expect(ln.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
    expect(ln.schedule).toHaveBeenCalledTimes(1);
  });

  it('reports a refused permission without scheduling', async () => {
    native.value = true;
    ln.requestPermissions.mockResolvedValueOnce({ display: 'denied' });
    expect(await applyReminder({ enabled: true, hour: 8, minute: 0 }, text)).toBe('denied');
    expect(ln.schedule).not.toHaveBeenCalled();
  });

  it('cancels when turned off', async () => {
    native.value = true;
    expect(await applyReminder({ enabled: false, hour: 8, minute: 0 }, text)).toBe('cancelled');
    expect(ln.cancel).toHaveBeenCalled();
    expect(ln.schedule).not.toHaveBeenCalled();
  });
});
