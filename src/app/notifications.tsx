import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SkierPicture } from '@/grafica/skier-picture';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { enablePush, markPushAsked } from '@/features/push/push';
import { useTheme } from '@/hooks/use-theme';

const t = strings.notifications;

/** Asked once, after the first team save (F1): the browser's question follows the tap. */
export default function NotificationsAsk() {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const enable = async () => {
    setBusy(true);
    try {
      await enablePush();
      close();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <Sheet title={t.askTitle}>
      <Screen>
        <View style={styles.hero}>
          <SkierPicture gender="M" nation="ITA" size={100} />
          <ThemedText style={styles.center}>{t.askText}</ThemedText>
        </View>
        <Button label={t.enableFirst} onPress={() => void enable()} loading={busy} />
        <Button
          label={t.notNow}
          variant="secondary"
          onPress={() => {
            markPushAsked();
            close();
          }}
        />
        {error && <ThemedText style={{ color: theme.danger }}>{t.error}</ThemedText>}
      </Screen>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
