import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Supabase's built-in email service sends only the link: the 6-digit code needs
// a custom email template, which needs a custom SMTP service. Turn on after that.
const EMAIL_CODE_ENABLED = false;

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Passwordless sign-in: Supabase emails a link (and, once a custom email
 * service lets us edit the template, a 6-digit code that also works in Expo Go).
 */
export default function LoginScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signing in through the email link (even in another browser tab) closes this screen.
  useEffect(() => {
    if (session) leave();
  }, [session]);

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
    if (verifyError) setError(strings.login.invalidCode);
    // On success the session effect above closes the screen.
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
            {EMAIL_CODE_ENABLED && (
              <>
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
                <Button
                  label={strings.login.verify}
                  onPress={verifyCode}
                  loading={busy}
                  disabled={code.trim().length < 6}
                />
              </>
            )}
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
