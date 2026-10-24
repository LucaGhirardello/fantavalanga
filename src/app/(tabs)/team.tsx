import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';

// Placeholder until phase 5 (team creation and management).
export default function TeamScreen() {
  const { session } = useAuth();
  return (
    <ThemedView style={styles.container}>
      <View style={styles.content}>
        {session ? (
          <ThemedText>{strings.team.comingSoon}</ThemedText>
        ) : (
          <>
            <ThemedText>{strings.team.loginNeeded}</ThemedText>
            <Button label={strings.login.button} onPress={() => router.push('/login')} />
          </>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.three,
  },
});
