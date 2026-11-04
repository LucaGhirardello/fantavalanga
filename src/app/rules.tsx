import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAsync } from '@/hooks/use-async';
import { AUTO_BONUS_POINTS, FINALS_MAX_SCORING_RANK, MALUS_POINTS, WORLD_CUP_POINTS } from '@/scoring';

const t = strings.rules;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The rules in short (SPEC 3). Points come from the scoring module and the jury catalog. */
export default function RulesScreen() {
  const loadJury = useCallback(async () => {
    const { data } = await supabase.from('jury_bonus_types').select('label, description, points').eq('active', true).order('sort_order');
    return data ?? [];
  }, []);
  const jury = useAsync(loadJury);

  return (
    <Screen>
      {t.sections.map((section) => (
        <Section key={section.title} title={section.title}>
          {section.text.map((line) => (
            <ThemedText key={line} type="small">
              {line}
            </ThemedText>
          ))}
        </Section>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        {t.scale(WORLD_CUP_POINTS)}
      </ThemedText>
      <ThemedText type="small">{t.finals(FINALS_MAX_SCORING_RANK)}</ThemedText>

      <Section title={t.autoTitle}>
        {Object.entries(AUTO_BONUS_POINTS).map(([code, points]) => (
          <Line key={code} label={t.auto[code] ?? code} points={points} />
        ))}
      </Section>
      <Section title={t.malusTitle}>
        {Object.entries(MALUS_POINTS).map(([code, points]) => (
          <Line key={code} label={t.malus[code] ?? code} points={points} />
        ))}
      </Section>
      <Section title={t.juryTitle}>
        <ThemedText type="small">{t.juryText}</ThemedText>
        {(jury.data ?? []).map((j) => (
          <Line key={j.label} label={`${j.label}: ${j.description}`} points={j.points} />
        ))}
      </Section>
      <Section title={t.otherTitle}>
        {t.other.map((line) => (
          <ThemedText key={line} type="small">
            {line}
          </ThemedText>
        ))}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

function Line({ label, points }: { label: string; points: number }) {
  return (
    <View style={styles.line}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{signed(points)}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
