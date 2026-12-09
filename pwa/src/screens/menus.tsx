/**
 * Menu-type screens: MainActivity, SpecialPrayersActivity, SimplePrayersActivity,
 * Simple*Activity and SettingsActivity.
 */
import { prayers, type PrayerId } from '../core/content';
import { useNavigation } from '../app/navigation';
import { HOME, parentOf, type Route } from '../app/routes';
import { LANGUAGE_PREFS, useI18n, useSettings } from '../app/settings';
import { Background, ChoiceList, Icon, MenuCard, Screen } from '../ui/components';
import { PrayerSections } from '../ui/PrayerSections';
import { ReminderSettings } from '../ui/ReminderSettings';
import { isNativeApp } from '../app/native';

/** "Previous" for menu screens: their fixed Android parent. */
function useParentBack(route: Route): () => void {
  const { goBack } = useNavigation();
  return () => goBack(parentOf(route) ?? HOME);
}

export function HomeScreen() {
  const { t } = useI18n();
  const { navigate } = useNavigation();
  return (
    <div className="screen">
      <Background portrait="lights_wrath_vert" landscape="lights_wrath_horiz" />
      <header className="screen-header">
        <h1 className="screen-title">{t('title_welcome')}</h1>
      </header>
      <main className="screen-body">
        <p className="welcome">{t('txt_welcome')}</p>
        <div className="card-list">
          <MenuCard
            icon="cross"
            title={t('title_special_prayers')}
            subtitle={t('txt_card_special_prayers')}
            onClick={() => navigate({ name: 'specialPrayers' })}
          />
          <MenuCard
            icon="book"
            title={t('title_simple_prayers')}
            subtitle={t('txt_card_simple_prayers')}
            onClick={() => navigate({ name: 'simplePrayers' })}
          />
        </div>
        <div className="footer-action">
          <button type="button" className="btn btn-text" onClick={() => navigate({ name: 'settings' })}>
            <Icon name="settings" size={20} />
            {t('title_settings')}
          </button>
        </div>
      </main>
    </div>
  );
}

export function SpecialPrayersScreen() {
  const { t } = useI18n();
  const { navigate } = useNavigation();
  const back = useParentBack({ name: 'specialPrayers' });
  return (
    <Screen title={t('title_special_prayers')} background={{ portrait: 'tuure_vert', landscape: 'tuure_horiz' }} onPrev={back}>
      <div className="card-list">
        <MenuCard icon="rosary" title={t('title_rosary')} subtitle={t('txt_card_rosary')} onClick={() => navigate({ name: 'rosaryHome' })} />
        <MenuCard
          icon="christmas_star"
          title={t('title_ninth')}
          subtitle={t('txt_card_ninth')}
          onClick={() => navigate({ name: 'ninthHome' })}
        />
      </div>
    </Screen>
  );
}

export function SimplePrayersScreen() {
  const { t } = useI18n();
  const { navigate } = useNavigation();
  const back = useParentBack({ name: 'simplePrayers' });
  return (
    <Screen title={t('title_simple_prayers')} background={{ portrait: 'tuure_vert', landscape: 'tuure_horiz' }} onPrev={back}>
      <div className="card-list">
        {prayers.simpleOrder.map((id) => (
          <MenuCard
            key={id}
            icon="simple_prayer"
            title={t(prayers.screens[id].sections[0]!.titleKey)}
            onClick={() => navigate({ name: 'prayer', id })}
          />
        ))}
      </div>
    </Screen>
  );
}

export function SimplePrayerScreen({ id }: { id: PrayerId }) {
  const { t } = useI18n();
  const { reset } = useNavigation();
  const back = useParentBack({ name: 'prayer', id });
  const { sections } = prayers.screens[id];
  return (
    <Screen
      title={t(sections[0]!.titleKey)}
      background={{ portrait: 'tuure_2_vert', landscape: 'tuure_2_horiz' }}
      onPrev={back}
      onHome={() => reset(HOME)}
    >
      <PrayerSections sections={sections} />
    </Screen>
  );
}

export function SettingsScreen() {
  const { t, list, locale } = useI18n();
  const { language, setLanguage } = useSettings();
  const back = useParentBack({ name: 'settings' });
  const labels = list('settings_language_values');
  return (
    <Screen title={t('title_settings')} background={{ portrait: 'tuure_vert', landscape: 'tuure_horiz' }} onPrev={back}>
      <ChoiceList
        legend={t('preferences_language')}
        options={LANGUAGE_PREFS.map((value, i) => ({ value, label: labels[i] ?? value }))}
        value={language}
        onChange={(v) => v && setLanguage(v)}
      />
      {isNativeApp() && <ReminderSettings />}
      <p className="footer-action">
        <a className="btn btn-text" href={`${import.meta.env.BASE_URL}privacy.html${locale === 'en' ? '#en' : ''}`}>
          {t('web_privacy')}
        </a>
      </p>
    </Screen>
  );
}
