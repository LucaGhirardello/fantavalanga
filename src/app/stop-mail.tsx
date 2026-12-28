import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { LEGAL, strings } from '@/constants/strings';
import { supabase } from '@/lib/supabase';

const t = strings.stopMail;

/**
 * "Non voglio più ricevere queste mail", from the link in the automatic emails (27/12/2026).
 * No sign-in; a button, because email scanners open every link by themselves.
 */
export default function StopMailScreen() {
  const token = useLocalSearchParams<{ t?: string }>().t ?? '';
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'bad' | 'error'>('ask');

  async function stop() {
    setState('busy');
    if (!/^[0-9a-f-]{36}$/i.test(token)) return setState('bad');
    const { data, error } = await supabase.rpc('stop_player_mails', { p_token: token });
    setState(error ? 'error' : data ? 'done' : 'bad');
  }

  if (state === 'done') {
    return (
      <Screen>
        <ThemedText type="subtitle">{t.done}</ThemedText>
        <ThemedText>{t.doneText}</ThemedText>
      </Screen>
    );
  }
  return (
    <Screen>
      <ThemedText type="subtitle">{t.ask}</ThemedText>
      <ThemedText>{t.text}</ThemedText>
      {state === 'bad' && <ThemedText>{t.bad(LEGAL.contact)}</ThemedText>}
      {state === 'error' && <ThemedText>{t.error}</ThemedText>}
      <Button label={t.button} onPress={() => void stop()} loading={state === 'busy'} />
    </Screen>
  );
}
