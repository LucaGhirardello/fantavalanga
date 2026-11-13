import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { calendarUrl, webcalUrl } from './file';

const t = strings.calendarSync;

/** "Le gare nel tuo calendario" (SPEC 5b, F5): subscribe, or copy the link for Google Calendar. */
export function CalendarCard() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    // The browser's clipboard (the app runs on the web for now).
    if (Platform.OS === 'web' && navigator.clipboard) {
      await navigator.clipboard.writeText(calendarUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };
  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">{t.title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.text}
      </ThemedText>
      <View style={styles.buttons}>
        <Button label={t.subscribe} onPress={() => void Linking.openURL(webcalUrl())} />
        {Platform.OS === 'web' && <Button label={copied ? t.copied : t.copy} variant="secondary" onPress={() => void copy()} />}
      </View>
      <ThemedText type="footnote" themeColor="textSecondary">
        {t.googleHint}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  buttons: {
    gap: Spacing.two,
  },
});
