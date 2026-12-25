import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';

import { blockTeam, unblockTeam } from './blocks';

/**
 * «Blocca questo giocatore» on a team card (App Store guideline 1.2, 23/12/2026): after a
 * confirmation, that player's team and leagues show with a neutral name and no photo, only
 * for you. On a blocked team the same place offers «Sblocca».
 */
export function BlockLink({ teamId, blocked }: { teamId: number; blocked: boolean }) {
  const t = strings.block;
  const theme = useTheme();
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');

  async function run(action: (id: number) => Promise<void>) {
    setState('sending');
    try {
      await action(teamId);
      setState('idle');
      setOpen(false);
    } catch {
      setState('error');
    }
  }

  return (
    <View style={styles.box}>
      {blocked ? (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t.blockedNote}
          </ThemedText>
          <Chip label={t.unblock} selected={false} onPress={() => void run(unblockTeam)} />
        </>
      ) : !open ? (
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
            <Chip label={t.confirm} selected={false} onPress={() => void run(blockTeam)} />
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
  box: { alignItems: 'center', gap: Spacing.two },
  link: { minHeight: MinTouch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
