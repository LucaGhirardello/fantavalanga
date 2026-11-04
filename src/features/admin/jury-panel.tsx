import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { addJuryBonus, deleteJuryBonus, type AdminJuryBonus, type AdminResult, type JuryBonusType } from './api';
import { isUrl, juryCandidates, juryWarnings, type JuryAthlete } from './jury';

const t = strings.admin.race;

interface JuryPanelProps {
  raceId: number;
  results: AdminResult[];
  jury: AdminJuryBonus[];
  catalog: JuryBonusType[];
  /** Athletes of the race's gender, to award before the results arrive. */
  athletes: JuryAthlete[];
  /** Called after a bonus is added or removed, to reload the race. */
  onChanged: () => Promise<void>;
}

/** The jury bonuses of a race: list with delete, and the form to award a new one. */
export function JuryPanel({ raceId, results, jury, catalog, athletes, onChanged }: JuryPanelProps) {
  const theme = useTheme();
  const [athleteId, setAthleteId] = useState<number | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [evidence, setEvidence] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const activeTypes = catalog.filter((c) => c.active);
  const type = activeTypes.find((c) => c.code === code);
  const candidates = juryCandidates(results, athletes, search);
  const pickedName =
    results.find((r) => r.athlete_id === athleteId)?.name ??
    athletes.filter((a) => a.id === athleteId).map((a) => `${a.first_name} ${a.last_name}`)[0] ??
    '';
  const already = jury.filter((j) => j.athlete_id === athleteId).reduce((sum, j) => sum + j.points, 0);
  const warnings =
    athleteId !== null && type
      ? juryWarnings(
          results.find((r) => r.athlete_id === athleteId),
          already,
          type.points,
        )
      : [];

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await onChanged();
      setMessage({ text: done, error: false });
    } catch (e) {
      setMessage({ text: strings.admin.error(e instanceof Error ? e.message : String(e)), error: true });
    } finally {
      setBusy(false);
    }
  }

  function assign() {
    if (athleteId === null || !type) {
      setMessage({ text: t.needAll, error: true });
      return;
    }
    const name = pickedName;
    void run(async () => {
      await addJuryBonus(raceId, athleteId, type, evidence.trim());
      setAthleteId(null);
      setCode(null);
      setEvidence('');
      setSearch('');
    }, t.awarded(name, type.label));
  }

  return (
    <View style={styles.panel}>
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
          {athleteId !== null ? `: ${pickedName}` : ''}
        </ThemedText>
        <TextField value={search} onChangeText={setSearch} placeholder={t.searchAll} autoCorrect={false} />
        <View style={styles.wrap}>
          {candidates.map((c) => (
            <Chip
              key={c.athleteId}
              label={c.result ? `${c.result} ${c.name}` : c.name}
              selected={athleteId === c.athleteId}
              onPress={() => setAthleteId(c.athleteId)}
            />
          ))}
        </View>
        {warnings.map((w) => (
          <ThemedText key={w} type="small" style={{ color: theme.danger }}>
            {t.warnings[w]}
          </ThemedText>
        ))}
        <TextField
          label={t.evidence}
          value={evidence}
          onChangeText={setEvidence}
          placeholder={t.evidencePlaceholder}
          autoCapitalize="none"
        />
        {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}
        <Button label={t.assign} onPress={assign} loading={busy} disabled={athleteId === null || !type} />
      </Card>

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
            {j.evidence_url !== '' &&
              (isUrl(j.evidence_url) ? (
                <ThemedText type="small" themeColor="accent" onPress={() => Linking.openURL(j.evidence_url)} numberOfLines={1}>
                  {j.evidence_url}
                </ThemedText>
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  {j.evidence_url}
                </ThemedText>
              ))}
            {j.source === 'auto' && (
              <ThemedText type="small" themeColor="textSecondary">
                {t.auto}
              </ThemedText>
            )}
          </View>
          <Chip
            label={strings.admin.delete}
            selected={false}
            onPress={() => {
              if (!busy) void run(() => deleteJuryBonus(j.id), strings.admin.saved);
            }}
          />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.three,
  },
  form: {
    gap: Spacing.two,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});
