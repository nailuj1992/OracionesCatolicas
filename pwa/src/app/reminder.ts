/**
 * Daily prayer reminder — a local notification at a chosen time, native app only
 * (browsers would need a push server; the app has no backend and stays free of one).
 */
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { isNativeApp } from './native';

export interface ReminderPref {
  enabled: boolean;
  /** 24-hour local time. */
  hour: number;
  minute: number;
}

export const DEFAULT_REMINDER: ReminderPref = { enabled: false, hour: 20, minute: 0 };
const STORAGE_KEY = 'pref_reminder';
export const REMINDER_ID = 1;

export function loadReminder(): ReminderPref {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<ReminderPref> | null;
    if (!v) return DEFAULT_REMINDER;
    return {
      enabled: v.enabled === true,
      hour: isHour(v.hour) ? v.hour : DEFAULT_REMINDER.hour,
      minute: isMinute(v.minute) ? v.minute : DEFAULT_REMINDER.minute,
    };
  } catch {
    return DEFAULT_REMINDER;
  }
}

export function saveReminder(pref: ReminderPref): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pref));
  } catch {
    /* private mode */
  }
}

const isHour = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 23;
const isMinute = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 59;

/** "HH:MM" for <input type="time">. */
export const toTimeValue = ({ hour, minute }: ReminderPref): string =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** Parses "HH:MM"; returns null for anything else. */
export function parseTimeValue(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  return isHour(hour) && isMinute(minute) ? { hour, minute } : null;
}

/** The repeating daily notification for a preference. */
export function buildReminder(pref: ReminderPref, text: { title: string; body: string }): LocalNotificationSchema {
  return {
    id: REMINDER_ID,
    title: text.title,
    body: text.body,
    schedule: { on: { hour: pref.hour, minute: pref.minute }, allowWhileIdle: true },
  };
}

export type ReminderResult = 'scheduled' | 'cancelled' | 'denied' | 'unsupported';

/** Applies the preference: (re)schedules or cancels. Asks for permission when enabling. */
export async function applyReminder(pref: ReminderPref, text: { title: string; body: string }): Promise<ReminderResult> {
  if (!isNativeApp()) return 'unsupported';
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
  if (!pref.enabled) return 'cancelled';

  let { display } = await LocalNotifications.checkPermissions();
  if (display !== 'granted') ({ display } = await LocalNotifications.requestPermissions());
  if (display !== 'granted') return 'denied';

  await LocalNotifications.schedule({ notifications: [buildReminder(pref, text)] });
  return 'scheduled';
}
