import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { createLeague, joinLeague, leagueErrorText } from '@/features/leagues/api';
import { useTheme } from '@/hooks/use-theme';

const t = strings.leagues;

/** "Crea una lega" or "Ho un codice", each on its own page (Luca, 22/11). */
export default function LeagueFormScreen() {
  const theme = useTheme();
  const mode = useLocalSearchParams<{ mode?: string }>().mode === 'join' ? 'join' : 'create';
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const league = mode === 'create' ? await createLeague(value) : await joinLeague(value);
      router.replace({ pathname: '/league', params: { id: String(league.id) } });
    } catch (e) {
      setMessage(leagueErrorText(e));
      setBusy(false);
    }
  }

  const ready = mode === 'create' ? value.trim().length >= 2 : value.trim().length >= 6;
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: mode === 'create' ? t.create : t.join }} />
      <Card style={styles.form}>
        {mode === 'create' ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {t.createHint}
            </ThemedText>
            <TextField value={value} onChangeText={setValue} placeholder={t.namePlaceholder} maxLength={40} autoFocus onSubmitEditing={() => ready && run()} />
          </>
        ) : (
          <TextField
            value={value}
            onChangeText={setValue}
            placeholder={t.codePlaceholder}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={10}
            autoFocus
            onSubmitEditing={() => ready && run()}
          />
        )}
        <Button label={mode === 'create' ? t.createButton : t.joinButton} onPress={run} loading={busy} disabled={!ready} />
        {message && <ThemedText style={{ color: theme.danger }}>{message}</ThemedText>}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
});
