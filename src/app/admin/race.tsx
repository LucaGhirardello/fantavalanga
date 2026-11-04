import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import {
  addJuryBonus,
  deleteJuryBonus,
  loadCatalog,
  loadRace,
  setInjuryDnf,
  type AdminResult,
} from '@/features/admin/api';
import { raceState, raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatWeekday } from '@/lib/format';

const t = strings.admin.race;

/** Finished the race (needed for jury bonuses, SPEC 3.5). */
const finished = (r: AdminResult) => r.status === 'OK';

export default function AdminRace() {
  const theme = useTheme();
  const raceId = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(() => Promise.all([loadRace(raceId), loadCatalog()]), [raceId]);
  const { data, error, loading, reload } = useAsync(load, { refreshOnFocus: true });

  const [athleteId, setAthleteId] = useState<number | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [evidence, setEvidence] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const [{ race, results, jury }, catalog] = data;
  const activeTypes = catalog.filter((c) => c.active);
  const selected = results.find((r) => r.athlete_id === athleteId);
  // Top 10 by default; the search finds anyone else in the results.
  const query = search.trim().toLowerCase();
  const candidates = (query ? results.filter((r) => r.name.toLowerCase().includes(query)) : results).slice(0, 10);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await reload();
      setMessage({ text: strings.admin.saved, error: false });
    } catch (e) {
      setMessage({ text: strings.admin.error(e instanceof Error ? e.message : String(e)), error: true });
    } finally {
      setBusy(false);
    }
  }

  function assign() {
    const type = activeTypes.find((c) => c.code === code);
    if (athleteId === null || !type || !/^https?:\/\/\S+$/.test(evidence.trim())) {
      setMessage({ text: t.needAll, error: true });
      return;
    }
    run(async () => {
      await addJuryBonus(raceId, athleteId, type, evidence.trim());
      setAthleteId(null);
      setCode(null);
      setEvidence('');
    });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: raceTitle(race) }} />
      <ThemedText type="small" themeColor="textSecondary">
        {strings.points.round(race.round_number)} · {formatWeekday(race.race_date)} · {raceState(race)}
      </ThemedText>
      {message && (
        <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>
      )}
      <View style={styles.wrap}>
        <Chip
          label={strings.admin.raceEdit.edit}
          selected={false}
          onPress={() => router.push({ pathname: '/admin/race-edit', params: { id: String(raceId) } })}
        />
        <Chip
          label={strings.admin.csv.open}
          selected={false}
          onPress={() => router.push({ pathname: '/admin/race-csv', params: { id: String(raceId) } })}
        />
      </View>

      {/* Jury bonuses */}
      <ThemedText type="smallBold">{t.jury}</ThemedText>
      {jury.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.noJury}
        </ThemedText>
      )}
      {jury.map((j) => (
        <Card key={j.id} style={styles.line}>
          <View style={styles.flex}>
            <ThemedText type="smallBold">
              {j.athlete_name} · {j.label} +{j.points}
            </ThemedText>
            <ThemedText type="small" themeColor="accent" onPress={() => Linking.openURL(j.evidence_url)} numberOfLines={1}>
              {j.evidence_url}
            </ThemedText>
            {j.source === 'auto' && (
              <ThemedText type="small" themeColor="textSecondary">
                {t.auto}
              </ThemedText>
            )}
          </View>
          <Chip label={strings.admin.delete} selected={false} onPress={() => !busy && run(() => deleteJuryBonus(j.id))} />
        </Card>
      ))}

      {results.length > 0 && (
        <Card outlined style={styles.form}>
          <ThemedText type="smallBold">{t.addJury}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t.capHint}
          </ThemedText>
          <ThemedText type="small">{t.pickBonus}</ThemedText>
          <View style={styles.wrap}>
            {activeTypes.map((c) => (
              <Chip key={c.code} label={`${c.label} +${c.points}`} selected={code === c.code} onPress={() => setCode(c.code)} />
            ))}
          </View>
          <ThemedText type="small">
            {t.pickAthlete}
            {selected ? `: ${selected.name}` : ''}
          </ThemedText>
          <TextField value={search} onChangeText={setSearch} placeholder={strings.admin.athletesScreen.search} />
          <View style={styles.wrap}>
            {candidates.map((r) => (
              <Chip
                key={r.athlete_id}
                label={`${r.rank ?? r.status} ${r.name}`}
                selected={athleteId === r.athlete_id}
                onPress={() => setAthleteId(r.athlete_id)}
              />
            ))}
          </View>
          {selected && !finished(selected) && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {t.notFinished}
            </ThemedText>
          )}
          <TextField
            label={t.evidence}
            value={evidence}
            onChangeText={setEvidence}
            placeholder={t.evidencePlaceholder}
            autoCapitalize="none"
            keyboardType="url"
          />
          <Button label={t.assign} onPress={assign} loading={busy} />
        </Card>
      )}

      {/* Results */}
      <ThemedText type="smallBold">{t.results}</ThemedText>
      {results.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t.noResults}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {t.injuryHint}
          </ThemedText>
          {results.map((r) => (
            <View key={r.athlete_id} style={[styles.line, styles.result]}>
              <ThemedText type="small" style={styles.rank}>
                {r.rank ?? '–'}
              </ThemedText>
              <ThemedText type="small" style={styles.flex}>
                {r.name} ({r.nation}){r.status !== 'OK' ? ` · ${strings.resultStatus[r.status] ?? r.status}` : ''}
              </ThemedText>
              {r.status === 'DNF' && (
                <Chip
                  label={t.injury}
                  selected={r.injury_dnf}
                  onPress={() => !busy && run(() => setInjuryDnf(raceId, r.athlete_id, !r.injury_dnf))}
                />
              )}
            </View>
          ))}
        </>
      )}
      {loading && <ThemedText type="small">{strings.admin.loading}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  result: {
    paddingVertical: Spacing.one,
  },
  rank: {
    width: 28,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: Spacing.two,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});
