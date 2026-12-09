/**
 * Native (Capacitor) bridges. Everything degrades to a web fallback, so screens can call
 * these without checking the platform.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/** Running inside the iOS/Android app shell (not a browser / installed PWA). */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/** Light tap feedback for counted prayers (Hail Mary, Glory Be, joys). */
export function tick(): void {
  if (isNativeApp()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.(8); // Android browsers; iOS Safari ignores it
  } catch {
    /* not allowed / not supported */
  }
}
