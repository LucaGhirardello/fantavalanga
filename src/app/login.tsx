import Ionicons from '@expo/vector-icons/Ionicons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { GoogleWebButton } from '@/components/google-web-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Wordmark } from '@/components/wordmark';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { peekPendingInvite, takePendingInvite } from '@/features/leagues/pending-invite';
import { OnScene } from '@/grafica/on-scene';
import { useTheme } from '@/hooks/use-theme';
import { LanguageSwitch } from '@/i18n/language-switch';
import { webBlur } from '@/lib/web-style';
import { useAuth } from '@/lib/auth';
import { enabledProviders, type OAuthProvider } from '@/lib/auth-providers';
import { googleButtonAvailable } from '@/lib/google-web';
import { suggestEmail } from '@/lib/email-typo';
import { appleAvailable, authRedirect, signInWithAppleNative, signInWithProviderInApp } from '@/lib/native-auth';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The one-time code is in our own email template (supabase/templates), sent through
// Brevo since 30/11 (docs/EMAIL.md). Supabase's built-in service sends only the link.
const EMAIL_CODE_ENABLED = true;
// Supabase's "Email OTP Length": 8 on the project today (checked 01/12), 6 once Luca
// shortens it. The field takes both, so the setting can change without a new app version.
const CODE_MIN_LENGTH = 6;
const CODE_MAX_LENGTH = 8;
// Supabase sends one address a new email only every 60 seconds.
const RESEND_MS = 60_000;
// Email link and password form. Off from 28/11 to 30/11, when Supabase's built-in email
// service (about 2 emails an hour for the whole site) was the only one; false hides both.
const EMAIL_LINK_ENABLED = true;
// Sign in with Apple only on iPhone (App Store rule 4.8 with Google sign-in); shown only once
// the Apple provider is also on in Supabase. Web and Android would need more Apple setup.
const APPLE_ENABLED = Platform.OS === 'ios';

const PROVIDER_ICONS = { google: 'logo-google', apple: 'logo-apple' } as const;

// After signing in: the app (with the intro the first time), or back to the invite that
// sent here (Luca, 24/11). The code is taken, so nothing else opens the invite again.
// On the site, an invite opened before signing in travels inside the sign-in link (Luca,
// 28/11): the email link often opens in another browser (e.g. from the Gmail app), which
// does not have the code kept on the device, and the friend ended up outside the league.
async function webRedirect(): Promise<string> {
  const code = await peekPendingInvite();
  return code ? `${authRedirect()}/join?lega=${encodeURIComponent(code)}` : authRedirect();
}

const leave = () =>
  void takePendingInvite().then((code) => (code ? router.replace({ pathname: '/join', params: { code } }) : router.replace('/')));

/**
 * The first screen for anyone not signed in (as in FantaSanremo's app): Google or
 * Apple when switched on in Supabase (web for now), or passwordless email: a code to
 * type here (since 24/12/2026 the first thing shown), or the button in the same email.
 */
export default function LoginScreen() {
  // Over this week's scene, as the tabs (Luca, 16/11).
  return (
    <OnScene>
      <LoginForm />
    </OnScene>
  );
}

function LoginForm() {
  const theme = useTheme();
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  // Email + password (L3): only accounts made with a password, e.g. the reviewers' demo.
  const [withPassword, setWithPassword] = useState(false);
  const [password, setPassword] = useState('');
  // "Intendevi …@gmail.com?" when the address looks mistyped (24/12/2026).
  const [suggestion, setSuggestion] = useState<string | null>(null);
  // The last email sent: "Rimanda l'email" waits until Supabase accepts another one.
  const [sent, setSent] = useState<{ address: string; at: number } | null>(null);
  const [resent, setResent] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState<OAuthProvider[]>([]);
  const showEmail = EMAIL_LINK_ENABLED;

  useEffect(() => {
    // The providers switched on in Supabase; on iPhone, Apple only where its sheet exists.
    void (async () => {
      const list = await enabledProviders();
      const apple = Platform.OS !== 'ios' || (await appleAvailable());
      setProviders(list.filter((p) => p !== 'apple' || (APPLE_ENABLED && apple)));
    })();
  }, []);

  async function withProvider(provider: OAuthProvider) {
    setError(null);
    if (Platform.OS === 'web') {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: await webRedirect() } });
      if (oauthError) setError(strings.login.oauthError);
      return;
    }
    // In the apps: Apple's own sheet on iPhone, the provider's page in a secure sheet otherwise.
    const ok = provider === 'apple' && Platform.OS === 'ios' ? await signInWithAppleNative() : await signInWithProviderInApp(provider);
    if (ok === false) setError(strings.login.oauthError);
  }

  // Signing in through the email link (even in another browser tab) closes this screen.
  useEffect(() => {
    if (session) leave();
  }, [session]);

  // Over the scene: frosted glass (blurred background) so the text stays readable.
  const inputStyle = [styles.input, webBlur, { backgroundColor: theme.backgroundElement, color: theme.text }];

  const waitSeconds = sent ? Math.max(0, Math.ceil((sent.at + RESEND_MS - now) / 1000)) : 0;
  const waiting = waitSeconds > 0;
  useEffect(() => {
    if (step !== 'code' || !waiting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step, waiting]);

  /** Checks the address first: a likely typo is shown before anything is sent. */
  async function sendCode() {
    const address = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(address)) {
      setSuggestion(null);
      setError(strings.login.invalidEmail);
      return;
    }
    const meant = suggestEmail(address);
    if (meant) {
      setError(null);
      setSuggestion(meant);
      return;
    }
    await sendTo(address);
  }

  async function sendTo(address: string) {
    setSuggestion(null);
    setError(null);
    setEmail(address);
    // Back from "Usa un'altra email" with the same address: its code is still good.
    if (sent?.address === address && Date.now() < sent.at + RESEND_MS) {
      setNow(Date.now());
      setStep('code');
      return;
    }
    const again = step === 'code';
    setResent(false);
    setBusy(true);
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: address,
      // The link opens the app on the phone (fantavalanga://auth) or the site in the browser.
      options: { emailRedirectTo: Platform.OS === 'web' ? await webRedirect() : authRedirect() },
    });
    setBusy(false);
    if (sendError) {
      setError(strings.login.sendError);
      return;
    }
    const at = Date.now();
    setNow(at);
    setSent({ address, at });
    setResent(again);
    setCode('');
    setStep('code');
  }

  async function signInWithPassword() {
    setBusy(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (signInError) setError(strings.login.passwordError);
    // On success the session effect closes the screen.
  }

  async function verifyCode() {
    setBusy(true);
    setError(null);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (verifyError) setError(strings.login.invalidCode);
    // On success the session effect above closes the screen.
  }

  const quickLink = (icon: React.ComponentProps<typeof Ionicons>['name'], label: string, href: '/rules') => (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.quick, webBlur, { backgroundColor: theme.backgroundElement, borderColor: theme.barBorder }, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={theme.accent} />
      <ThemedText type="small">{label}</ThemedText>
    </Pressable>
  );

  const googleError = useCallback(() => setError(strings.login.oauthError), []);
  const providerButton = (provider: OAuthProvider) =>
    // On the website, Google's own button: Google then shows fantavalanga.com (22/11).
    provider === 'google' && googleButtonAvailable() ? (
      <GoogleWebButton key={provider} onError={googleError} />
    ) : provider === 'apple' && Platform.OS === 'ios' ? (
      // Apple's own button on iPhone, as the App Store review expects (Luca, 11/12).
      <AppleAuthentication.AppleAuthenticationButton
        key={provider}
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={
          // The login screen always sits on the dark scene: the white button reads on it.
          AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
        }
        cornerRadius={12}
        style={styles.appleButton}
        onPress={() => void withProvider(provider)}
      />
    ) : (

    <Pressable
      key={provider}
      accessibilityRole="button"
      onPress={() => void withProvider(provider)}
      style={({ pressed }) => [styles.provider, webBlur, { borderColor: theme.barBorder, backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
      <Ionicons name={PROVIDER_ICONS[provider]} size={20} color={theme.text} />
      <ThemedText type="smallBold">{strings.login[provider]}</ThemedText>
    </Pressable>
    );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.form}>
        <View style={styles.brand}>
          <Wordmark size={28} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {strings.login.welcome}
          </ThemedText>
        </View>
        {/* P1 (prova del 23/11): the rules can be read without an account, the price list
            only after signing in; then one «Registrati o accedi» as in the other apps. */}
        {/* While waiting for the code, only the code: the field stays above the keyboard. */}
        {step === 'email' && <View style={styles.quickRow}>{quickLink('book-outline', strings.login.rules, '/rules')}</View>}
        <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
          {step === 'email' ? strings.login.title : strings.login.codeTitle}
        </ThemedText>
        {step === 'email' ? (
          <>
            {providers.map(providerButton)}
            {showEmail && providers.length > 0 && (
              <View style={styles.orRow}>
                <View style={[styles.orLine, { backgroundColor: theme.backgroundSelected }]} />
                <ThemedText type="small" themeColor="textSecondary">
                  {strings.login.or}
                </ThemedText>
                <View style={[styles.orLine, { backgroundColor: theme.backgroundSelected }]} />
              </View>
            )}
            {/* The email part in one glass card, readable over the scene (UX 18/11). */}
            {showEmail && (
            <Card style={styles.emailCard}>
            {!withPassword && (
              <ThemedText type="small" themeColor="textSecondary">
                {strings.login.intro}
              </ThemedText>
            )}
            <ThemedText type="smallBold">{strings.login.emailLabel}</ThemedText>
            <TextInput
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setSuggestion(null);
              }}
              onSubmitEditing={withPassword ? undefined : sendCode}
              placeholder={strings.login.emailPlaceholder}
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={inputStyle}
            />
            {withPassword ? (
              <>
                <ThemedText type="smallBold">{strings.login.passwordLabel}</ThemedText>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  onSubmitEditing={signInWithPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="current-password"
                  accessibilityLabel={strings.login.passwordLabel}
                  style={inputStyle}
                />
                <Button label={strings.login.passwordButton} onPress={signInWithPassword} loading={busy} disabled={!email.trim() || !password} />
              </>
            ) : (
              <>
                {suggestion && (
                  <View style={styles.typo} accessibilityLiveRegion="polite">
                    <ThemedText type="smallBold">{strings.login.typo(suggestion)}</ThemedText>
                    <Button label={strings.login.typoYes} onPress={() => void sendTo(suggestion)} loading={busy} />
                    <Button label={strings.login.typoNo} variant="secondary" onPress={() => void sendTo(email.trim().toLowerCase())} disabled={busy} />
                  </View>
                )}
                {!suggestion && <Button label={strings.login.sendCode} onPress={sendCode} loading={busy} />}
              </>
            )}
            </Card>
            )}
            {showEmail && (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              accessibilityRole="button"
              style={styles.center}
              onPress={() => {
                setWithPassword((v) => !v);
                setSuggestion(null);
                setError(null);
              }}>
              {withPassword ? strings.login.backToLink : strings.login.withPassword}
            </ThemedText>
            )}
          </>
        ) : (
          <Card style={styles.codeCard}>
            <ThemedText style={styles.center}>{strings.login.codeSent(email)}</ThemedText>
            {EMAIL_CODE_ENABLED && (
              <>
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  onSubmitEditing={verifyCode}
                  placeholder="········"
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel={strings.login.codeLabel}
                  autoFocus
                  autoComplete="one-time-code"
                  keyboardType="number-pad"
                  maxLength={CODE_MAX_LENGTH}
                  style={[inputStyle, styles.code]}
                />
                <Button
                  label={strings.login.verify}
                  onPress={verifyCode}
                  loading={busy}
                  disabled={code.trim().length < CODE_MIN_LENGTH}
                />
              </>
            )}
            {error && <ThemedText style={[styles.center, { color: theme.danger }]}>{error}</ThemedText>}
            {resent && !error && (
              <ThemedText type="smallBold" style={styles.center} accessibilityLiveRegion="polite">
                {strings.login.resent}
              </ThemedText>
            )}
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {strings.login.spam}
            </ThemedText>
            <Button
              label={waiting ? strings.login.resendIn(waitSeconds) : strings.login.resend}
              variant="secondary"
              onPress={() => void sendTo(email)}
              disabled={busy || waiting}
            />
            <ThemedText
              type="small"
              themeColor="accent"
              accessibilityRole="button"
              style={styles.center}
              onPress={() => {
                setStep('email');
                setCode('');
                setResent(false);
                setError(null);
              }}>
              {strings.login.changeEmail}
            </ThemedText>
          </Card>
        )}
        {error && step === 'email' && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {strings.legal.mailNote}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          <ThemedText type="small" themeColor="accent" onPress={() => router.push('/privacy')}>
            {strings.legal.privacyLink}
          </ThemedText>
          {' · '}
          <ThemedText type="small" themeColor="accent" onPress={() => router.push('/elimina-account')}>
            {strings.legal.deletionLink}
          </ThemedText>
        </ThemedText>
        <LanguageSwitch />
      </View>
      </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emailCard: {
    gap: Spacing.two,
  },
  codeCard: {
    gap: Spacing.three,
  },
  typo: {
    gap: Spacing.two,
  },
  fill: {
    flex: 1,
  },
  scroll: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  brand: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  quick: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    borderRadius: 14,
    borderWidth: 1,
  },
  appleButton: {
    width: '100%',
    height: 48,
  },
  provider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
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
