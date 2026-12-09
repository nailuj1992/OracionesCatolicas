/**
 * "Install the app" hint. iOS Safari has no install API: users must use Share → Add to Home
 * Screen, so we explain it. Chromium browsers fire `beforeinstallprompt`, so we offer a button.
 */

export type InstallHint = 'ios' | 'prompt' | null;

export interface InstallEnv {
  userAgent: string;
  maxTouchPoints: number;
  /** Already running from the home screen. */
  standalone: boolean;
  /** A deferred `beforeinstallprompt` event is available. */
  canPrompt: boolean;
  dismissed: boolean;
}

export function isIOS(userAgent: string, maxTouchPoints: number): boolean {
  // iPadOS 13+ reports a Mac user agent; touch support gives it away.
  return /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
}

export function installHint(env: InstallEnv): InstallHint {
  if (env.standalone || env.dismissed) return null;
  if (env.canPrompt) return 'prompt';
  return isIOS(env.userAgent, env.maxTouchPoints) ? 'ios' : null;
}

export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export const DISMISS_KEY = 'pwa_install_dismissed';

export function isDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismiss(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Chromium's install event (not in the TS DOM lib). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
