import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Passwordless sign-in: Supabase emails a 6-digit code (and a link).
 * The code works everywhere, including Expo Go; the link works on the web.
 */
export default function LoginScreen() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inputStyle = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];

  async function sendCode() {
    const address = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(address)) {
      setError(strings.login.invalidEmail);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: Platform.OS === 'web' ? window.location.origin : undefined },
    });
    setBusy(false);
    if (sendError) {
      setError(strings.login.sendError);
      return;
    }
    setEmail(address);
    setStep('code');
  }

  async function verifyCode() {
    setBusy(true);
    setError(null);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (verifyError) {
      setError(strings.login.invalidCode);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <ThemedView style={styles.container}>
      <View style={styles.form}>
        {step === 'email' ? (
          <>
            <ThemedText>{strings.login.intro}</ThemedText>
            <ThemedText type="smallBold">{strings.login.emailLabel}</ThemedText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={sendCode}
              placeholder={strings.login.emailPlaceholder}
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={inputStyle}
            />
            <Button label={strings.login.sendCode} onPress={sendCode} loading={busy} />
          </>
        ) : (
          <>
            <ThemedText>{strings.login.codeSent(email)}</ThemedText>
            <ThemedText type="smallBold">{strings.login.codeLabel}</ThemedText>
            <TextInput
              value={code}
              onChangeText={setCode}
              onSubmitEditing={verifyCode}
              placeholder="123456"
              placeholderTextColor={theme.textSecondary}
              autoComplete="one-time-code"
              keyboardType="number-pad"
              maxLength={6}
              style={[inputStyle, styles.code]}
            />
            <Button label={strings.login.verify} onPress={verifyCode} loading={busy} disabled={code.trim().length < 6} />
            <Button
              label={strings.login.changeEmail}
              variant="secondary"
              onPress={() => {
                setStep('email');
                setCode('');
                setError(null);
              }}
            />
          </>
        )}
        {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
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
  form: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.three,
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  code: {
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
  },
});
