import { useCallback, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { usePanelStyle } from '@/components/panel';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { CAPTAIN_MULTIPLIER, type Discipline, type ResultStatus } from '@/scoring';

import { simulate, type SimInput } from './simulate';

const t = strings.rules.sim;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const DISCIPLINES: Discipline[] = ['SL', 'GS', 'SG', 'DH'];
const STATUSES: ResultStatus[] = ['OK', 'DNF', 'DSQ', 'DNQ_RUN2'];

const numberOr = (text: string, fallback: number | null) => {
  const n = Number(text.replace(',', '.'));
  return text.trim() === '' || Number.isNaN(n) ? fallback : n;
};

/** "Prova i punti": pick a result, bonuses and captain, see the points step by step (E3). */
export function Simulator() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const loadJury = useCallback(async () => {
    const { data } = await supabase.from('jury_bonus_types').select('code, label, points').eq('active', true).order('sort_order');
    return data ?? [];
  }, []);
  const catalog = useAsync(loadJury);

  const [discipline, setDiscipline] = useState<Discipline>('GS');
  const [status, setStatus] = useState<ResultStatus>('OK');
  const [rank, setRank] = useState('1');
  const [bib, setBib] = useState('7');
  const [run1, setRun1] = useState('');
  const [gap, setGap] = useState('');
  const [bestRun2, setBestRun2] = useState(false);
  const [home, setHome] = useState(false);
  const [first, setFirst] = useState(false);
  const [finals, setFinals] = useState(false);
  const [captain, setCaptain] = useState(false);
  const [jury, setJury] = useState<string[]>([]);

  const twoRuns = discipline === 'SL' || discipline === 'GS';
  const r = numberOr(rank, 1) ?? 1;
  const input: SimInput = {
    discipline,
    status,
    rank: r,
    bib: numberOr(bib, 1) ?? 1,
    run1Rank: numberOr(run1, null),
    bestRun2,
    gapSeconds: numberOr(gap, null),
    italianAtHome: home,
    firstPoints: first,
    finals,
    jury: (catalog.data ?? []).filter((j) => jury.includes(j.code)).map((j) => ({ code: j.code, points: j.points })),
    captain,
  };
  const result = simulate(input);
  const label = (code: string) => strings.scoreCodes[code] ?? catalog.data?.find((j) => j.code === code)?.label ?? code;

  return (
    <View style={styles.block}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>

      <Group title={t.discipline}>
        {DISCIPLINES.map((d) => (
          <Chip key={d} label={strings.disciplines[d]} selected={discipline === d} onPress={() => setDiscipline(d)} />
        ))}
      </Group>
      <Group title={t.result}>
        {STATUSES.filter((s) => s !== 'DNQ_RUN2' || twoRuns).map((s) => (
          <Chip key={s} label={t.statuses[s]} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </Group>

      <View style={styles.fields}>
        {status === 'OK' && (
          <View style={styles.field}>
            <TextField label={t.rank} value={rank} onChangeText={setRank} keyboardType="number-pad" maxLength={2} />
          </View>
        )}
        <View style={styles.field}>
          <TextField label={t.bib} value={bib} onChangeText={setBib} keyboardType="number-pad" maxLength={2} />
        </View>
        {status === 'OK' && twoRuns && (
          <View style={styles.field}>
            <TextField label={t.run1} value={run1} onChangeText={setRun1} keyboardType="number-pad" maxLength={2} placeholder="–" />
          </View>
        )}
        {status === 'OK' && (r === 1 || r === 2) && (
          <View style={styles.field}>
            <TextField label={r === 1 ? t.lead : t.gap} value={gap} onChangeText={setGap} keyboardType="decimal-pad" maxLength={5} placeholder="0,50" />
          </View>
        )}
      </View>

      <Card>
        {status === 'OK' && twoRuns && <Toggle label={t.bestRun2} value={bestRun2} onChange={setBestRun2} />}
        <Toggle label={t.home} value={home} onChange={setHome} />
        <Toggle label={t.firstPoints} value={first} onChange={setFirst} />
        <Toggle label={t.finals} value={finals} onChange={setFinals} />
        <Toggle label={t.captain} value={captain} onChange={setCaptain} />
      </Card>

      {(catalog.data ?? []).length > 0 && (
        <Group title={t.jury}>
          {(catalog.data ?? []).map((j) => (
            <Chip
              key={j.code}
              label={`${j.label} ${signed(j.points)}`}
              selected={jury.includes(j.code)}
              onPress={() => setJury(jury.includes(j.code) ? jury.filter((c) => c !== j.code) : [...jury, j.code])}
            />
          ))}
        </Group>
      )}

      <View style={[styles.result, ...panel, { borderColor: theme.accent }]} accessibilityLiveRegion="polite">
        <ThemedText type="smallBold">{t.steps}</ThemedText>
        {result.items.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {t.zero}
          </ThemedText>
        )}
        {result.items.map((item, i) => (
          <View key={i} style={styles.line}>
            <ThemedText type="small" style={styles.flex}>
              {label(item.code)}
            </ThemedText>
            <ThemedText type="smallBold" style={{ color: item.points < 0 ? theme.danger : item.code === 'BASE' ? theme.text : theme.success }}>
              {signed(item.points)}
            </ThemedText>
          </View>
        ))}
        {captain && (
          <View style={styles.line}>
            <ThemedText type="small" style={styles.flex}>
              {t.captainLine(result.race)}
            </ThemedText>
            <ThemedText type="smallBold">×{CAPTAIN_MULTIPLIER}</ThemedText>
          </View>
        )}
        <View style={[styles.line, styles.totalLine, { borderTopColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold" style={styles.flex}>
            {t.total}
          </ThemedText>
          <ThemedText type="subtitle">{result.total}</ThemedText>
        </View>
        {jury.length > 0 && status !== 'OK' && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.juryNeedsFinish}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <ThemedText type="footnote" themeColor="textSecondary">
        {title}
      </ThemedText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.toggle}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.accent }} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.one + 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  fields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  field: {
    flexGrow: 1,
    flexBasis: 140,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: Spacing.two,
  },
  result: {
    borderWidth: 2,
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.one + 2,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  totalLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    marginTop: Spacing.one,
  },
  flex: {
    flex: 1,
  },
});
