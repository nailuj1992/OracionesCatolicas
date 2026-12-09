import type { PrayerSection } from '../core/content';
import { useI18n } from '../app/settings';

/** Keys rendered as quiet stage directions rather than prayer text. */
const MUTED_KEYS = new Set(['txt_rosary_reflection', 'txt_rosary_pause', 'txt_ninth_child_jesus_prayer_pause']);

export function PrayerLines({ keys }: { keys: string[] }) {
  const { t } = useI18n();
  return (
    <div className="prayer-text">
      {keys.map((key, i) => (
        <p key={i} className={key === 'txt_amen' ? 'amen' : MUTED_KEYS.has(key) ? 'reflection' : undefined}>
          {t(key)}
        </p>
      ))}
    </div>
  );
}

/**
 * Renders a prayer screen's sections. The first section's title is the screen title,
 * so it is skipped here; later sections (e.g. the rosary offering) get their own heading.
 */
export function PrayerSections({ sections }: { sections: PrayerSection[] }) {
  const { t } = useI18n();
  return (
    <>
      {sections.map((s, i) => (
        <section key={s.titleKey + i} className="section">
          {i > 0 && <h2 className="section-title">{t(s.titleKey)}</h2>}
          <PrayerLines keys={s.lineKeys} />
        </section>
      ))}
    </>
  );
}
