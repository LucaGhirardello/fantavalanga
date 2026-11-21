import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PushPrefs } from '@/push/plan';

import { DEFAULT_PREFS, disablePush, enablePush, loadPrefs, pushState, savePrefs, type PushState } from './push';

const t = strings.notifications;
const TYPES = ['lock', 'results', 'start'] as const;

/** "Avvisi" in the Profile: this device on or off, and one switch per type (F1). */
export function PushSettings() {
  const theme = useTheme();
  const [state, setState] = useState<PushState | null>(null);
  const [prefs, setPrefs] = useState<PushPrefs>(DEFAULT_PREFS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    void pushState().then(setState);
    void loadPrefs().then(setPrefs).catch(() => {});
  }, []);

  const toggle = (key: keyof PushPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    // Saved at once; on failure the switch goes back.
    savePrefs(next).catch(() => setPrefs(prefs));
  };

  const run = async (action: () => Promise<PushState>) => {
    setBusy(true);
    setError(false);
    try {
      setState(await action());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (state === null) return null;
  return (
    <View style={styles.box}>
      {state === 'unsupported' && <ThemedText type="small" themeColor="textSecondary">{t.unsupported}</ThemedText>}
      {state === 'denied' && <ThemedText type="small" themeColor="textSecondary">{t.denied}</ThemedText>}
      {/* On by default (21/11): when off, it was turned off here; a quiet way to turn it back on. */}
      {state === 'off' && (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {t.offNow}
          </ThemedText>
          <Button label={t.enable} variant="secondary" onPress={() => void run(enablePush)} loading={busy} />
        </>
      )}
      {state === 'on' && (
        <>
          <ThemedText type="smallBold">{t.enabled}</ThemedText>
          {TYPES.map((key) => (
            <View key={key} style={[styles.row, { borderTopColor: theme.backgroundSelected }]}>
              <View style={styles.flex}>
                <ThemedText>{t[key]}</ThemedText>
                <ThemedText type="footnote" themeColor="textSecondary">
                  {t[`${key}Hint`]}
                </ThemedText>
              </View>
              <Switch
                value={prefs[key]}
                onValueChange={() => toggle(key)}
                accessibilityLabel={t[key]}
                trackColor={{ true: theme.success, false: theme.backgroundSelected }}
                // react-native-web also reads activeThumbColor (green by default otherwise).
                {...({ thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } as object)}
              />
            </View>
          ))}
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.rules}
          </ThemedText>
          <Button label={t.disable} variant="secondary" onPress={() => void run(disablePush)} loading={busy} />
        </>
      )}
      {error && <ThemedText style={{ color: theme.danger }}>{t.error}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouch + Spacing.two,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
