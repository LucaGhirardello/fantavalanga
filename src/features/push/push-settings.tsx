import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PushPrefs } from '@/push/plan';

import { Sentry, sentryOn } from '@/lib/sentry';

import { DEFAULT_PREFS, disablePush, enablePush, loadPrefs, openNativePushSettings, pushState, savePrefs, type PushState } from './push';
import { nativePushSupported } from './push-native';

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
    // Back from the phone's settings: show whether the notifications were allowed there.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void pushState().then(setState).catch(() => {});
    });
    return () => sub.remove();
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
    } catch (e) {
      if (sentryOn) Sentry.captureException(e);
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (state === null) return null;
  const native = nativePushSupported();
  return (
    <View style={styles.box}>
      {state === 'unsupported' && <ThemedText type="small" themeColor="textSecondary">{t.unsupported}</ThemedText>}
      {state === 'denied' && !native && <ThemedText type="small" themeColor="textSecondary">{t.denied}</ThemedText>}
      {/* Phone apps: refused in the system dialog, which won't show again; only the settings can undo it. */}
      {state === 'denied' && native && (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {t.deniedApp}
          </ThemedText>
          <Button label={t.openSettings} variant="secondary" onPress={() => void openNativePushSettings().catch(() => setError(true))} />
        </>
      )}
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
