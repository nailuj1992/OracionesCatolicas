/** Daily reminder controls (Settings), shown only inside the native app. */
import { useEffect, useRef, useState } from 'react';
import { applyReminder, loadReminder, parseTimeValue, saveReminder, toTimeValue, type ReminderPref } from '../app/reminder';
import { useI18n } from '../app/settings';

export function ReminderSettings() {
  const i18n = useI18n();
  const { t } = i18n;
  const [pref, setPref] = useState<ReminderPref>(loadReminder);
  const [denied, setDenied] = useState(false);
  const text = { title: t('app_name'), body: t('web_reminder_body') };

  const update = async (next: ReminderPref) => {
    setPref(next);
    saveReminder(next);
    const result = await applyReminder(next, text);
    setDenied(result === 'denied');
    if (result === 'denied') {
      const off = { ...next, enabled: false };
      setPref(off);
      saveReminder(off);
    }
  };

  // The notification text is fixed at scheduling time: reschedule when the language changes.
  const lastLocale = useRef(i18n.locale);
  useEffect(() => {
    if (lastLocale.current === i18n.locale) return;
    lastLocale.current = i18n.locale;
    if (pref.enabled) void applyReminder(pref, text);
  });

  return (
    <fieldset className="choice-list reminder">
      <legend>{t('web_reminder_title')}</legend>
      <label className="card choice">
        <input type="checkbox" checked={pref.enabled} onChange={(e) => void update({ ...pref, enabled: e.target.checked })} />
        <span>{t('web_reminder_enable')}</span>
      </label>
      {pref.enabled && (
        <label className="card choice reminder-time">
          <span>{t('web_reminder_time')}</span>
          <input
            type="time"
            value={toTimeValue(pref)}
            onChange={(e) => {
              const time = parseTimeValue(e.target.value);
              if (time) void update({ ...pref, ...time });
            }}
          />
        </label>
      )}
      {denied && (
        <p className="choice-hint" role="alert">
          {t('web_reminder_denied')}
        </p>
      )}
    </fieldset>
  );
}
