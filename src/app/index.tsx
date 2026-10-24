import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { checkSupabaseConnection, isSupabaseConfigured } from '@/lib/supabase';

type BackendStatus = 'checking' | 'connected' | 'notConfigured' | 'error';

export default function HomeScreen() {
  const [status, setStatus] = useState<BackendStatus>(
    isSupabaseConfigured ? 'checking' : 'notConfigured',
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    checkSupabaseConnection().then((ok) => setStatus(ok ? 'connected' : 'error'));
  }, []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" style={styles.center}>
          {strings.appName}
        </ThemedText>
        <ThemedText type="subtitle" style={styles.center}>
          {strings.tagline}
        </ThemedText>
        <ThemedText style={styles.center}>{strings.home.comingSoon}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {strings.backend[status]}
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
