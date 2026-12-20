import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

type Target = { teamId: number; leagueId?: undefined } | { leagueId: number; teamId?: undefined };

/**
 * «Segnala nome o foto» (Luca, 20/12/2026; App Store guideline 1.2): a small link that
 * opens two choices, name or photo, and sends the report (report_content). The admin
 * reads it in Admin → Segnalazioni. Inline, so it works the same on web and phones.
 */
export function ReportLink(target: Target) {
  const t = strings.report;
  const theme = useTheme();
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function send(reason: 'name' | 'photo') {
    setState('sending');
    const { error } = await supabase.rpc('report_content', {
      p_team_id: target.teamId ?? null,
      p_league_id: target.leagueId ?? null,
      p_reason: reason,
    });
    setState(error ? 'error' : 'sent');
    if (!error) setOpen(false);
  }

  if (state === 'sent') {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {t.sent}
      </ThemedText>
    );
  }

  return (
    <View style={styles.box}>
      {!open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8} style={styles.link}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.underline}>
            {t.open}
          </ThemedText>
        </Pressable>
      ) : !session ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t.loginNeeded}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t.question}
          </ThemedText>
          <View style={styles.row}>
            <Chip label={t.name} selected={false} onPress={() => void send('name')} />
            <Chip label={t.photo} selected={false} onPress={() => void send('photo')} />
            <Chip label={t.cancel} selected={false} onPress={() => setOpen(false)} />
          </View>
        </>
      )}
      {state === 'error' && (
        <ThemedText type="small" style={[styles.center, { color: theme.danger }]}>
          {t.error}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.two, marginTop: Spacing.three },
  link: { minHeight: MinTouch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
