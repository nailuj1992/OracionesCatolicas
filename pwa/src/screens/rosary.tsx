/** RosaryHomeActivity + every Rosary*Activity, driven by core/rosary. */
import { useState } from 'react';
import { getMysteryGroup, prayers, rosary, type MysteryGroupId } from '../core/content';
import { position, total } from '../core/counter';
import { back, beadImage, closingIntentionKey, isClosing, mysteryLocationKeys, next, startRosary, type RosaryState } from '../core/rosary';
import { mysteryGroupForDate } from '../core/schedule';
import { useNavigation } from '../app/navigation';
import { useI18n } from '../app/settings';
import { ChoiceList, imageUrl, Screen, type ScreenProps } from '../ui/components';
import { PrayerLines, PrayerSections } from '../ui/PrayerSections';
import { tick, useFlowNavigation } from './flowHooks';

export function RosaryHomeScreen() {
  const { t } = useI18n();
  const { navigate, goBack, reset } = useNavigation();
  const [choice, setChoice] = useState<MysteryGroupId | null>(null);

  const begin = () => {
    const group = choice ?? mysteryGroupForDate(new Date());
    navigate({ name: 'rosary', state: startRosary(group) });
  };

  return (
    <Screen
      title={t('title_rosary')}
      background={{ portrait: 'lights_wrath_2_vert', landscape: 'lights_wrath_2_horiz' }}
      onPrev={() => goBack({ name: 'specialPrayers' })}
      onNext={begin}
      nextKey="txt_begin"
      onHome={() => reset({ name: 'home' })}
    >
      <ChoiceList
        legend={t('txt_rosary_choose_mystery')}
        options={rosary.groups.map((g) => ({ value: g.id, label: t(`title_rosary_${g.id}_with_days`) }))}
        value={choice}
        onChange={setChoice}
        hint={<p>{t('txt_rosary_auto_mystery')}</p>}
      />
    </Screen>
  );
}

export function RosaryFlowScreen({ state }: { state: RosaryState }) {
  const { t } = useI18n();
  const flow = useFlowNavigation<RosaryState>((s) => ({ name: 'rosary', state: s }));
  const group = getMysteryGroup(state.group);
  const s = state.step;

  const location = (mystery: number): string => {
    const keys = mysteryLocationKeys(state.group, mystery);
    return keys ? `${t(keys.ordinalKey)} ${t(keys.singularKey)}` : t('txt_rosary_last_part');
  };

  const common: Omit<ScreenProps, 'title' | 'children'> = {
    background: { portrait: group.image.portrait, landscape: group.image.landscape },
    onPrev: () => flow.backward(back(state)),
    onNext: () => {
      if (s.screen === 'hailMary') tick();
      flow.forward(next(state));
    },
    onHome: flow.home,
    confirmHome: true,
  };

  const bead = beadImage(s);
  const beadImg = bead && bead !== 'rosary_empty' ? <img className="bead-image" src={imageUrl(bead)} alt="" /> : null;
  const sections = (id: keyof typeof prayers.screens) => prayers.screens[id].sections;
  const titleOf = (id: keyof typeof prayers.screens) => t(sections(id)[0]!.titleKey);

  switch (s.screen) {
    case 'mysteries':
      return (
        <Screen {...common} eyebrow={t('title_rosary')} title={t(group.titleKey)} nextKey="txt_pray">
          <p className="schedule">{t(group.scheduleKey)}</p>
          <ol className="mystery-list">
            {group.mysteries.map((m) => (
              <li key={m.index}>{t(m.titleKey)}</li>
            ))}
          </ol>
        </Screen>
      );

    case 'begin':
    case 'apostlesCreed':
    case 'fatima': {
      const id = s.screen === 'begin' ? 'rosary_begin' : s.screen === 'apostlesCreed' ? 'apostles_creed' : 'fatima';
      return (
        <Screen {...common} eyebrow={s.screen === 'fatima' ? location(s.mystery) : t(group.titleKey)} title={titleOf(id)}>
          <PrayerSections sections={sections(id)} />
        </Screen>
      );
    }

    case 'currentMystery': {
      if (isClosing(s.mystery)) {
        return (
          <Screen {...common} title={t('title_rosary_last_part')}>
            <p className="mystery-name">{t('txt_rosary_last_part')}</p>
          </Screen>
        );
      }
      const mystery = group.mysteries[s.mystery]!;
      return (
        <Screen {...common} eyebrow={t(group.titleKey)} title={t('txt_rosary_current_mystery', location(s.mystery))}>
          <p className="mystery-name">{t(mystery.titleKey)}</p>
          <PrayerLines keys={mystery.paragraphKeys} />
        </Screen>
      );
    }

    case 'ourFather':
      return (
        <Screen {...common} eyebrow={location(s.mystery)} title={titleOf('our_father')}>
          {beadImg}
          <PrayerSections sections={sections('our_father')} />
        </Screen>
      );

    case 'hailMary': {
      const intention = closingIntentionKey(s);
      return (
        <Screen
          {...common}
          eyebrow={location(s.mystery)}
          title={titleOf('hail_mary')}
          progress={t('txt_progress', position(s.counter), total(s.counter))}
        >
          {intention && <p className="intention">{t(intention)}</p>}
          {beadImg}
          <PrayerSections sections={sections('hail_mary')} />
        </Screen>
      );
    }

    case 'gloryBe':
      return (
        <Screen {...common} eyebrow={location(s.mystery)} title={titleOf('glory_be')}>
          {beadImg}
          <PrayerSections sections={sections('glory_be')} />
        </Screen>
      );

    case 'hailHolyQueen':
      return (
        <Screen {...common} eyebrow={t('txt_rosary_last_part')} title={titleOf('hail_holy_queen')}>
          {beadImg}
          <PrayerSections sections={sections('hail_holy_queen')} />
        </Screen>
      );

    case 'end':
      return (
        <Screen {...common} eyebrow={t(group.titleKey)} title={titleOf('rosary_end')} nextKey="txt_end">
          <PrayerSections sections={sections('rosary_end')} />
        </Screen>
      );
  }
}
