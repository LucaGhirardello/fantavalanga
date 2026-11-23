import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { nameKey, useNameCheck } from '@/features/team/name-check';
import { useTeam } from '@/features/team/team-context';
import { useTheme } from '@/hooks/use-theme';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

const t = strings.teamName;

/** One space between words, as the server saves names when a team is created. */
const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');

/**
 * Profilo → Nome della squadra (Luca, 23/11): rename your team. The same rules as when it
 * is created: 2–30 characters, unique this season (capitals and spaces do not count),
 * "Nome già preso" with free names to tap. Only your own team (RLS on teams).
 */
export default function TeamNameScreen() {
  const theme = useTheme();
  const { state, reload } = useTeam();
  const team = state?.team ?? null;
  const [name, setName] = useState(team?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const check = useNameCheck(name);

  if (!team) return <Message text={t.noTeam} />;

  const same = nameKey(name) === nameKey(team.name) && tidy(name) === team.name;
  const taken = check.taken && !check.checking && !same;
  const valid = tidy(name).length >= 2 && tidy(name).length <= 30;

  async function save() {
    if (!team || !valid || taken || same) return;
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.from('teams').update({ name: tidy(name) }).eq('id', team.id);
    if (e) {
      errorHaptic();
      // 23505: someone took the same name a moment ago (unique index).
      setError(e.code === '23505' ? strings.team.create.taken : t.error);
      setBusy(false);
      return;
    }
    successHaptic();
    await reload();
    router.back();
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText>{t.intro}</ThemedText>
      <TextField
        label={t.label}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError(null);
        }}
        onSubmitEditing={save}
        maxLength={30}
        autoFocus
        style={taken ? { borderWidth: 1.5, borderColor: theme.danger } : undefined}
      />
      {taken && (
        <View style={styles.block} accessibilityLiveRegion="polite">
          <ThemedText type="smallBold" style={{ color: theme.danger }}>
            {strings.team.create.taken}
          </ThemedText>
          {check.suggestions.length > 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                {strings.team.create.tryThese}
              </ThemedText>
              <View style={styles.suggestions}>
                {check.suggestions.map((s) => (
                  <Chip key={s} label={s} selected={false} onPress={() => setName(s)} />
                ))}
              </View>
            </>
          )}
        </View>
      )}
      <Button label={t.save} onPress={save} loading={busy} disabled={!valid || taken || same || check.checking} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.one,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
