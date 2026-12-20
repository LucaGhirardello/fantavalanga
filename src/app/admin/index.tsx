import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { BrandFonts } from '@/constants/theme';
import { recomputeNow } from '@/features/admin/api';
import { useTheme } from '@/hooks/use-theme';

const SECTIONS: { label: string; href: Href }[] = [
  { label: strings.admin.races, href: '/admin/races' },
  { label: strings.admin.catalog, href: '/admin/catalog' },
  { label: strings.admin.presetsLink, href: '/admin/presets' },
  { label: strings.admin.photosLink, href: '/admin/photos' },
  { label: strings.admin.teamsLink, href: '/admin/teams' },
  { label: strings.admin.athletes, href: '/admin/athletes' },
  { label: strings.admin.runs, href: '/admin/runs' },
  { label: strings.admin.feedbackLink, href: '/admin/feedback' },
  { label: strings.admin.reportsLink, href: '/admin/reports' },
];

export default function AdminHome() {
  const theme = useTheme();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  async function recompute() {
    setRunning(true);
    setMessage(null);
    try {
      const { athleteScores, teamRounds } = await recomputeNow();
      setMessage({ text: strings.admin.recomputed(athleteScores, teamRounds), error: false });
    } catch (e) {
      setMessage({ text: strings.admin.error(e instanceof Error ? e.message : String(e)), error: true });
    } finally {
      setRunning(false);
    }
  }

  return (
    <Screen>
      <Button label={strings.admin.quickJury} onPress={() => router.push('/admin/jury')} />
      <ThemedText type="small" themeColor="textSecondary">
        {strings.admin.quickJuryHint}
      </ThemedText>
      {SECTIONS.map((s) => (
        <Card key={s.label} onPress={() => router.push(s.href)}>
          <ThemedText type="smallBold" style={styles.menuLabel}>
            {s.label} ›
          </ThemedText>
        </Card>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        {strings.admin.recomputeHint}
      </ThemedText>
      <Button label={strings.admin.recompute} onPress={recompute} loading={running} />
      {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Menu labels in the brand's font (11/12).
  menuLabel: {
    fontFamily: BrandFonts.medium,
    fontWeight: 'normal',
  },
});
