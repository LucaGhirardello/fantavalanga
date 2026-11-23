import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import { usePanelStyle } from '@/components/panel';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { Simulator } from '@/features/rules/simulator';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { AUTO_BONUS_POINTS, FINALS_MAX_SCORING_RANK, MALUS_POINTS, WORLD_CUP_POINTS } from '@/scoring';

const t = strings.rules;
type Tab = 'faq' | 'rules' | 'bonus' | 'sim';
const TABS: { tab: Tab; label: string }[] = [
  { tab: 'faq', label: t.faqTab },
  { tab: 'rules', label: t.rulesTab },
  { tab: 'bonus', label: t.bonusTab },
  { tab: 'sim', label: t.simTab },
];
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

interface Line {
  text: string;
  points?: number;
  /** Show the World Cup points table here instead of text. */
  table?: boolean;
}
interface Section {
  title: string;
  lines: Line[];
}

/** Rules (SPEC 3) in two parts, Regole and Bonus e Malus, with search. Points come from the scoring module and the jury catalog. */
export default function RulesScreen() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const [tab, setTab] = useState<Tab>('faq');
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
        // Searchable text for the table: "1° 100 2° 80 …".
        { text: WORLD_CUP_POINTS.map((p, i) => `${i + 1}° ${p}`).join(' '), table: true },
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
  // A search looks everywhere: questions, rules and bonuses.
  const faq = t.faq.filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q));
  const visible = (q ? [...rules, ...bonus] : tab === 'rules' ? rules : tab === 'bonus' ? bonus : [])
    .map((s) => ({ ...s, lines: q ? s.lines.filter((l) => l.text.toLowerCase().includes(q)) : s.lines }))
    .filter((s) => s.lines.length > 0);
  const showFaq = q ? faq.length > 0 : tab === 'faq';

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: theme.backgroundSelected }]}>
        {TABS.map((x) => {
          const on = tab === x.tab && !q;
          return (
            <PressableScale
              key={x.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                setTab(x.tab);
                setQuery('');
              }}
              style={[styles.segment, on && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type={on ? 'smallBold' : 'footnote'} numberOfLines={1}>
                {x.label}
              </ThemedText>
            </PressableScale>
          );
        })}
      </View>
      {tab !== 'sim' || q ? <TextField value={query} onChangeText={setQuery} placeholder={t.search} autoCorrect={false} /> : null}
      {tab === 'sim' && !q && <Simulator />}
      {q && !showFaq && visible.length === 0 && <ThemedText>{t.noMatch}</ThemedText>}
      {showFaq && (
        <View style={[styles.faqList, ...panel]}>
          {faq.map((f, i) => (
            <Faq key={f.q} q={f.q} a={f.a} separator={i > 0} open={!!q} />
          ))}
        </View>
      )}
      {visible.map((section) => (
        <View key={section.title} style={styles.section}>
          <ThemedText type="smallBold">{section.title}</ThemedText>
          {section.lines.map((line) =>
            line.table ? (
              <PointsTable key="table" />
            ) : (
            <View key={line.text} style={styles.line}>
              <ThemedText type="small" style={{ color: theme.accent }}>
                •
              </ThemedText>
              <ThemedText type="small" style={styles.flex}>
                {line.text}
              </ThemedText>
              {line.points !== undefined && <ThemedText type="smallBold">{signed(line.points)}</ThemedText>}
            </View>
            ),
          )}
        </View>
      ))}
    </Screen>
  );
}

/** One question; tap to show the answer. */
function Faq({ q, a, separator, open: forced }: { q: string; a: string; separator: boolean; open: boolean }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const shown = open || forced;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ expanded: shown }}
      onPress={() => setOpen(!open)}
      pressedScale={0.99}
      style={[styles.faq, separator && { borderTopColor: theme.backgroundSelected, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.line}>
        <ThemedText type="smallBold" style={styles.flex}>
          {q}
        </ThemedText>
        <Ionicons name={shown ? 'chevron-up' : 'chevron-down'} size={16} color={theme.textSecondary} />
      </View>
      {shown && (
        <ThemedText type="small" themeColor="textSecondary">
          {a}
        </ThemedText>
      )}
    </PressableScale>
  );
}

/** World Cup points: three columns of 10 positions each (1–10, 11–20, 21–30). */
function PointsTable() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const columns = [0, 1, 2].map((c) => WORLD_CUP_POINTS.slice(c * 10, c * 10 + 10).map((points, i) => ({ pos: c * 10 + i + 1, points })));
  return (
    <View style={[styles.table, ...panel]}>
      {columns.map((col, c) => (
        <View key={c} style={[styles.tableCol, c > 0 && { borderLeftWidth: 1, borderLeftColor: theme.backgroundSelected }]}>
          <View style={[styles.tableRow, { borderBottomColor: theme.backgroundSelected, borderBottomWidth: 1 }]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.tableCell}>
              {t.tablePosition}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.tableCell}>
              {t.tablePoints}
            </ThemedText>
          </View>
          {col.map((row) => (
            <View key={row.pos} style={styles.tableRow}>
              <ThemedText type="small" style={styles.tableCell}>
                {row.pos}°
              </ThemedText>
              <ThemedText type="smallBold" style={[styles.tableCell, { color: theme.highlight }]}>
                {row.points}
              </ThemedText>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  tableCol: {
    flex: 1,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.one,
  },
  tableCell: {
    flex: 1,
    textAlign: 'center',
  },
  segments: {
    flexDirection: 'row',
    padding: Spacing.half,
    borderRadius: Radius.small,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small - 2,
    paddingHorizontal: 2,
  },
  faqList: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  faq: {
    padding: Spacing.three,
    gap: Spacing.one,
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
