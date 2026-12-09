/** NinthHomeActivity + every Ninth*Activity, driven by core/ninth. */
import { useCallback, useState } from 'react';
import { getNinthDay, ninth, prayers, type PrayerId } from '../core/content';
import { position, total } from '../core/counter';
import { back, next, startNinth, type NinthState } from '../core/ninth';
import { ninthDayForDate } from '../core/schedule';
import { useNavigation } from '../app/navigation';
import { useI18n } from '../app/settings';
import { ChoiceList, Screen, Toast, type ScreenProps } from '../ui/components';
import { PrayerLines, PrayerSections } from '../ui/PrayerSections';
import { tick, useFlowNavigation } from './flowHooks';

const BACKGROUND = { portrait: 'lights_wrath_2_vert', landscape: 'lights_wrath_2_horiz' };

export function NinthHomeScreen() {
  const { t } = useI18n();
  const { navigate, goBack, reset } = useNavigation();
  const [choice, setChoice] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const begin = () => {
    const day = choice ?? ninthDayForDate(new Date());
    if (day === null) setToast(t('txt_ninth_today_not_suitable'));
    else navigate({ name: 'ninth', state: startNinth(day) });
  };

  return (
    <Screen
      title={t('title_ninth')}
      background={BACKGROUND}
      onPrev={() => goBack({ name: 'specialPrayers' })}
      onNext={begin}
      nextKey="txt_begin"
      onHome={() => reset({ name: 'home' })}
    >
      <ChoiceList
        legend={t('txt_ninth_choose_day')}
        options={ninth.days.map((d) => ({ value: d.index, label: t(`title_ninth_day_${d.index + 1}_with_days`) }))}
        value={choice}
        onChange={setChoice}
        hint={
          <>
            <p>{t('txt_ninth_auto_day')}</p>
            <p>{t('txt_ninth_auto_day_alert')}</p>
          </>
        }
      />
      {toast && <Toast message={toast} onDone={clearToast} />}
    </Screen>
  );
}

const FIXED_PRAYER: Partial<Record<NinthState['step']['screen'], PrayerId>> = {
  begin: 'ninth_begin',
  initialPrayer: 'ninth_initial_prayer',
  virginMary: 'ninth_virgin_mary_prayer',
  saintJoseph: 'ninth_saint_joseph_prayer',
  ourFather: 'our_father',
  childJesus: 'ninth_child_jesus_prayer',
  end: 'ninth_end',
};

export function NinthFlowScreen({ state }: { state: NinthState }) {
  const { t } = useI18n();
  const flow = useFlowNavigation<NinthState>((s) => ({ name: 'ninth', state: s }));
  const day = getNinthDay(state.day);
  const s = state.step;

  const common: Omit<ScreenProps, 'title' | 'children'> = {
    eyebrow: t(day.titleKey),
    background: BACKGROUND,
    onPrev: () => flow.backward(back(state)),
    onNext: () => {
      if ('counter' in s) tick();
      flow.forward(next(state));
    },
    onHome: flow.home,
    confirmHome: true,
  };

  const fixed = FIXED_PRAYER[s.screen];
  if (fixed) {
    const sections = prayers.screens[fixed].sections;
    return (
      <Screen {...common} title={t(sections[0]!.titleKey)} nextKey={s.screen === 'end' ? 'txt_end' : undefined}>
        <PrayerSections sections={sections} />
      </Screen>
    );
  }

  switch (s.screen) {
    case 'gloryBe':
    case 'hailMary': {
      const id = s.screen === 'gloryBe' ? 'glory_be' : 'hail_mary';
      const sections = prayers.screens[id].sections;
      return (
        <Screen {...common} title={t(sections[0]!.titleKey)} progress={t('txt_progress', position(s.counter), total(s.counter))}>
          <PrayerSections sections={sections} />
        </Screen>
      );
    }

    case 'consideration':
      return (
        <Screen {...common} title={t('title_consideration', t(day.titleKey))}>
          <PrayerLines keys={day.considerationKeys} />
        </Screen>
      );

    case 'paragraph':
      return (
        <Screen {...common} title={t('title_paragraph', t(day.scheduleKey).replace(/[()]/g, ''))}>
          <PrayerLines keys={day.paragraphKeys} />
        </Screen>
      );

    case 'joys': {
      const lineKey = ninth.joys.lineKeys[s.counter.current]!;
      return (
        <Screen {...common} title={t('title_ninth_joys')} progress={t('txt_progress', position(s.counter), total(s.counter))}>
          <div className="card joy">
            <p>{t(lineKey)}</p>
            <p className="joy-answer">{t(ninth.joys.answerKey)}</p>
          </div>
        </Screen>
      );
    }

    default:
      return null; // fixed prayers handled above
  }
}
