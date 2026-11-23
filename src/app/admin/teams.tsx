import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { nameKey } from '@/features/team/name-check';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

const t = strings.admin.teams;

interface TeamRow {
  id: number;
  name: string;
  extra_budget: number;
}

/** Teams whose name contains the text (capitals and spaces do not count), at most 20. */
async function findTeams(text: string): Promise<TeamRow[]> {
  const words = text.trim();
  if (words.length < 2) return [];
  const rows = must(
    await supabase.from('teams').select('id, name, extra_budget').ilike('name', `%${words.replace(/[%_]/g, '')}%`).order('name').limit(20),
    'search teams',
  );
  return rows.filter((r) => nameKey(r.name).includes(nameKey(words)) || r.name.toLowerCase().includes(words.toLowerCase()));
}

/**
 * Admin tools for teams (Luca, 23/11/2026): extra snowflakes (a higher budget for the
 * whole season) and bonus points straight to a team (also negative, with a reason).
 */
export default function AdminTeams() {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const load = useCallback(() => findTeams(query), [query]);
  const found = useAsync(load);
  const [picked, setPicked] = useState<TeamRow | null>(null);

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      <TextField
        label={t.search}
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => setQuery(search)}
        placeholder={t.searchPlaceholder}
        autoCorrect={false}
      />
      <Button label={t.find} variant="secondary" onPress={() => setQuery(search)} disabled={search.trim().length < 2} />

      {query !== '' && found.data && found.data.length === 0 && <ThemedText>{t.noneFound}</ThemedText>}
      {found.error && <ThemedText style={{ color: theme.danger }}>{strings.admin.error(found.error)}</ThemedText>}
      {!picked &&
        (found.data ?? []).map((team) => (
          <Pressable key={team.id} accessibilityRole="button" onPress={() => setPicked(team)}>
            <Card>
              <ThemedText type="smallBold">{team.name}</ThemedText>
              {team.extra_budget > 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t.extraNow(team.extra_budget)}
                </ThemedText>
              )}
            </Card>
          </Pressable>
        ))}

      {picked && <TeamTools key={picked.id} team={picked} onClose={() => setPicked(null)} onChanged={found.reload} />}
    </Screen>
  );
}

async function loadBonuses(teamId: number) {
  return must(
    await supabase.from('team_bonuses').select('id, points, reason, created_at').eq('team_id', teamId).order('created_at', { ascending: false }),
    'read bonuses',
  );
}

function TeamTools({ team, onClose, onChanged }: { team: TeamRow; onClose: () => void; onChanged: () => void }) {
  const theme = useTheme();
  // Extra snowflakes now, and how many to give or take (Luca, 23/11: more than one at a time).
  const [current, setCurrent] = useState(team.extra_budget);
  const [amount, setAmount] = useState('5');
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(() => loadBonuses(team.id), [team.id]);
  const bonuses = useAsync(load);

  const run = async (what: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    setBusy(true);
    setMessage(null);
    const { error } = await what();
    setBusy(false);
    if (error) {
      setMessage(strings.admin.error(error.message));
      return false;
    }
    setMessage(done);
    onChanged();
    return true;
  };

  const amountValue = Number(amount);
  const amountOk = Number.isInteger(amountValue) && amountValue > 0;
  const giveTo = Math.min(100, current + (amountOk ? amountValue : 0));
  const takeTo = Math.max(0, current - (amountOk ? amountValue : 0));
  const setExtra = async (next: number, done: string) => {
    if (await run(() => supabase.rpc('admin_set_extra_budget', { p_team_id: team.id, p_extra: next }), done)) setCurrent(next);
  };
  const pointsValue = Number(points);
  const bonusOk = Number.isInteger(pointsValue) && pointsValue !== 0 && Math.abs(pointsValue) <= 1000 && reason.trim().length >= 2;

  return (
    <View style={styles.block}>
      <View style={styles.titleRow}>
        <ThemedText type="subtitle" style={styles.flex}>
          {team.name}
        </ThemedText>
        <Button label={t.other} variant="secondary" onPress={onClose} />
      </View>

      <Card>
        <ThemedText type="smallBold">{t.extraTitle}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.extraText}
        </ThemedText>
        <ThemedText type="smallBold">{t.extraCurrent(current)}</ThemedText>
        <TextField label={t.amountLabel} value={amount} onChangeText={setAmount} keyboardType="number-pad" maxLength={3} />
        <View style={styles.quick}>
          {[1, 2, 5, 10].map((n) => (
            <Chip key={n} label={`+${n}`} selected={amountValue === n} onPress={() => setAmount(String(n))} />
          ))}
        </View>
        <Button
          label={t.give(giveTo - current, 100 + giveTo)}
          loading={busy}
          disabled={!amountOk || giveTo === current}
          onPress={() => setExtra(giveTo, t.given(giveTo - current))}
        />
        {current > 0 && (
          <Button
            label={t.take(current - takeTo, 100 + takeTo)}
            variant="secondary"
            disabled={busy || !amountOk}
            onPress={() => setExtra(takeTo, t.taken(current - takeTo))}
          />
        )}
      </Card>

      <Card>
        <ThemedText type="smallBold">{t.bonusTitle}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.bonusText}
        </ThemedText>
        <TextField label={t.pointsLabel} value={points} onChangeText={setPoints} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="10" />
        <TextField label={t.reasonLabel} value={reason} onChangeText={setReason} maxLength={120} placeholder={t.reasonPlaceholder} />
        <Button
          label={t.bonusSave}
          loading={busy}
          disabled={!bonusOk}
          onPress={async () => {
            const ok = await run(() => supabase.rpc('admin_add_team_bonus', { p_team_id: team.id, p_points: pointsValue, p_reason: reason.trim() }), t.bonusSaved);
            if (ok) {
              setPoints('');
              setReason('');
              await bonuses.reload();
            }
          }}
        />
        {(bonuses.data ?? []).map((b) => (
          <View key={b.id} style={styles.bonusRow}>
            <ThemedText type="smallBold" style={{ color: b.points < 0 ? theme.danger : theme.text }}>
              {b.points > 0 ? `+${b.points}` : b.points}
            </ThemedText>
            <ThemedText type="small" style={styles.flex}>
              {b.reason} · {new Date(b.created_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}
            </ThemedText>
            <Button
              label={t.remove}
              variant="secondary"
              disabled={busy}
              onPress={async () => {
                if (await run(() => supabase.rpc('admin_delete_team_bonus', { p_id: b.id }), t.removed)) await bonuses.reload();
              }}
            />
          </View>
        ))}
      </Card>

      {message && <ThemedText type="smallBold">{message}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  bonusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
