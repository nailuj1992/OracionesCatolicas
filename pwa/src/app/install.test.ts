import { describe, expect, it } from 'vitest';
import { installHint, isIOS, type InstallEnv } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

const env = (over: Partial<InstallEnv>): InstallEnv => ({
  userAgent: ANDROID,
  maxTouchPoints: 5,
  standalone: false,
  canPrompt: false,
  dismissed: false,
  ...over,
});

describe('install hint', () => {
  it('detects iPhone and iPadOS (desktop-class UA with touch), not Macs', () => {
    expect(isIOS(IPHONE, 5)).toBe(true);
    expect(isIOS(IPAD_DESKTOP_UA, 5)).toBe(true);
    expect(isIOS(IPAD_DESKTOP_UA, 0)).toBe(false);
    expect(isIOS(ANDROID, 5)).toBe(false);
  });

  it('explains Share → Add to Home Screen on iOS', () => {
    expect(installHint(env({ userAgent: IPHONE }))).toBe('ios');
  });

  it('offers the install button where the browser supports it', () => {
    expect(installHint(env({ canPrompt: true }))).toBe('prompt');
    expect(installHint(env({}))).toBeNull();
  });

  it('stays hidden once installed or dismissed', () => {
    expect(installHint(env({ userAgent: IPHONE, standalone: true }))).toBeNull();
    expect(installHint(env({ userAgent: IPHONE, dismissed: true }))).toBeNull();
    expect(installHint(env({ canPrompt: true, dismissed: true }))).toBeNull();
  });
});
