import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { AUTO_BONUS_POINTS, FINALS_MAX_SCORING_RANK, MALUS_POINTS, WORLD_CUP_POINTS } from '@/scoring';

const t = strings.rules;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

interface Line {
  text: string;
  points?: number;
}
interface Section {
  title: string;
  lines: Line[];
}

/** Rules (SPEC 3) in two parts, Regole and Bonus e Malus, with search. Points come from the scoring module and the jury catalog. */
export default function RulesScreen() {
  const theme = useTheme();
  const [tab, setTab] = useState<'rules' | 'bonus'>('rules');
  const [query, setQuery] = useState('');
  const loadJury = useCallback(async () => {
    const { data } = await supabase.from('jury_bonus_types').select('label, description, points').eq('active', true).order('sort_order');
    return data ?? [];
  }, []);
  const jury = useAsync(loadJury);

  const [team, rounds, points] = t.sections;
  const rules: Section[] = [
    { title: team.title, lines: team.text.map((text) => ({ text })) },
    { title: rounds.title, lines: rounds.text.map((text) => ({ text })) },
    {
      title: points.title,
      lines: [
        ...points.text.map((text) => ({ text })),
        { text: t.scale(WORLD_CUP_POINTS) },
        { text: t.finals(FINALS_MAX_SCORING_RANK) },
      ],
    },
    { title: t.otherTitle, lines: t.other.map((text) => ({ text })) },
  ];

  const bonus: Section[] = [
    { title: t.autoTitle, lines: Object.entries(AUTO_BONUS_POINTS).map(([code, points]) => ({ text: t.auto[code] ?? code, points })) },
    { title: t.malusTitle, lines: Object.entries(MALUS_POINTS).map(([code, points]) => ({ text: t.malus[code] ?? code, points })) },
    {
      title: t.juryTitle,
      lines: [{ text: t.juryText }, ...(jury.data ?? []).map((j) => ({ text: `${j.label}: ${j.description}`, points: j.points }))],
    },
  ];

  const q = query.trim().toLowerCase();
  const visible = (tab === 'rules' ? rules : bonus)
    .map((s) => ({ ...s, lines: q ? s.lines.filter((l) => l.text.toLowerCase().includes(q)) : s.lines }))
    .filter((s) => s.lines.length > 0);

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={styles.tabs}>
        <Chip label={t.rulesTab} selected={tab === 'rules'} onPress={() => setTab('rules')} />
        <Chip label={t.bonusTab} selected={tab === 'bonus'} onPress={() => setTab('bonus')} />
      </View>
      <TextField value={query} onChangeText={setQuery} placeholder={t.search} autoCorrect={false} />
      {visible.length === 0 && <ThemedText>{t.noMatch}</ThemedText>}
      {visible.map((section) => (
        <View key={section.title} style={styles.section}>
          <ThemedText type="smallBold">{section.title}</ThemedText>
          {section.lines.map((line) => (
            <View key={line.text} style={styles.line}>
              <ThemedText type="small" style={{ color: theme.accent }}>
                •
              </ThemedText>
              <ThemedText type="small" style={styles.flex}>
                {line.text}
              </ThemedText>
              {line.points !== undefined && <ThemedText type="smallBold">{signed(line.points)}</ThemedText>}
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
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
