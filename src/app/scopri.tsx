// fantavalanga.com/scopri (02/12, promotion): the first page of a visitor of the site who
// is not signed in (the site's home sends them here; the phone apps keep opening the
// sign-in). In a few seconds: what the game is, how it works, that it is not too late, the
// leagues with friends, and «Gioca gratis». The app-store buttons appear once STORE_LINKS
// (src/constants/site.ts) has the addresses; until then the page says "presto".
import { Redirect, router, type Href } from 'expo-router';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { STORE_LINKS } from '@/constants/site';
import { CURRENCY, LEGAL, strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { Illustration } from '@/grafica/illustration';
import { OnScene } from '@/grafica/on-scene';
import { INTRO_SCENE, INTRO_SIX, introCaptain, introCredits, introFall, introSixBackground, introSixSkier } from '@/grafica/scenes';
import { useTheme } from '@/hooks/use-theme';
import { LanguageSwitch } from '@/i18n/language-switch';
import { useAuth } from '@/lib/auth';

const t = strings.landing;

// The four pictures of the welcome pages, still.
const SIX = INTRO_SIX.map((_, i) => introSixSkier(i));
// Drawn when the page opens, in the app's language (17/12): labels and the currency name.
const pictures = (): string[][] => [
  [introSixBackground(strings.athletes.women.toUpperCase(), strings.athletes.men.toUpperCase()), ...SIX],
  [introCredits(57, CURRENCY.many)],
  [introCaptain()],
  [introFall(0.55)],
];

export default function DiscoverScreen() {
  const { session, loading } = useAuth();
  // Signed in already: straight to the game. The apps open the sign-in, not this page.
  if (!loading && session) return <Redirect href="/" />;
  if (Platform.OS !== 'web') return <Redirect href="/login" />;
  return (
    <OnScene shade={0.45}>
      <Discover />
    </OnScene>
  );
}

function Discover() {
  const { width } = useWindowDimensions();
  const pictureWidth = Math.min(300, width - Spacing.four * 4);
  const PICTURES = useMemo(() => pictures(), []);
  const play = () => router.push('/login');
  const go = (href: Href) => () => router.push(href);

  return (
    <SafeAreaView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.hero}>
            <Wordmark size={32} />
            <ThemedText type="title" style={styles.center} accessibilityRole="header">
              {t.title}
            </ThemedText>
            <ThemedText style={styles.center}>{t.lead}</ThemedText>
            <View style={styles.cta}>
              <Button label={t.play} onPress={play} />
            </View>
            <View style={styles.links}>
              <TextLink label={t.rules} icon="book-outline" onPress={go('/rules')} />
              <TextLink label={t.standings} icon="podium-outline" onPress={go('/standings')} />
            </View>
            <Stores />
          </View>

          <ThemedText type="subtitle" accessibilityRole="header" style={styles.center}>
            {t.howTitle}
          </ThemedText>
          {t.steps.map((step, i) => (
            <Card key={step.title} style={styles.step}>
              <View style={[styles.picture, { width: pictureWidth, height: (pictureWidth * INTRO_SCENE.height) / INTRO_SCENE.width }]}>
                {PICTURES[i].map((xml, k) => (
                  <Illustration key={k} xml={xml} style={StyleSheet.absoluteFill} />
                ))}
              </View>
              <ThemedText type="smallBold" style={styles.center}>
                {step.title}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                {step.text}
              </ThemedText>
            </Card>
          ))}

          <Card style={styles.block}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.lateTitle}
            </ThemedText>
            <ThemedText type="small">{t.lateText}</ThemedText>
          </Card>
          <Card style={styles.block}>
            <ThemedText type="subtitle" accessibilityRole="header">
              {t.friendsTitle}
            </ThemedText>
            <ThemedText type="small">{t.friendsText}</ThemedText>
          </Card>

          {/* In a card: under it the scene has the forest, where small text cannot be read. */}
          <Card style={styles.footer}>
            <View style={styles.cta}>
              <Button label={t.cta} onPress={play} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                {t.free}
              </ThemedText>
            </View>
            <View style={styles.links}>
              <TextLink label={t.privacy} onPress={go('/privacy')} />
              <TextLink label={t.contact} onPress={() => void Linking.openURL(`mailto:${LEGAL.contact}`)} />
            </View>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              {t.disclaimer}
            </ThemedText>
            <LanguageSwitch />
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** The app-store buttons once the apps are public; until then one line. */
function Stores() {
  const theme = useTheme();
  const stores = [
    { url: STORE_LINKS.ios, label: t.appStore, icon: 'logo-apple' as const },
    { url: STORE_LINKS.android, label: t.googlePlay, icon: 'logo-google-playstore' as const },
  ].filter((s) => s.url);
  if (!stores.length) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {t.storesSoon}
      </ThemedText>
    );
  }
  return (
    <View style={styles.links}>
      {stores.map((s) => (
        <Pressable
          key={s.url}
          accessibilityRole="link"
          onPress={() => void Linking.openURL(s.url)}
          style={({ pressed }) => [styles.store, { borderColor: theme.barBorder, backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
          <Ionicons name={s.icon} size={20} color={theme.text} />
          <ThemedText type="smallBold">{s.label}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

function TextLink({ label, icon, onPress }: { label: string; icon?: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}>
      {icon && <Ionicons name={icon} size={16} color={theme.text} />}
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { alignItems: 'center', padding: Spacing.four, paddingBottom: Spacing.six },
  column: { width: '100%', maxWidth: 520, gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.four },
  center: { textAlign: 'center' },
  cta: { width: '100%', maxWidth: 360, alignSelf: 'center', gap: Spacing.two },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.three },
  textLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 44, paddingHorizontal: Spacing.two },
  step: { alignItems: 'center', gap: Spacing.two },
  picture: { alignSelf: 'center' },
  block: { gap: Spacing.two },
  store: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48, paddingHorizontal: Spacing.four, borderRadius: 24, borderWidth: 1 },
  pressed: { opacity: 0.7 },
  footer: { gap: Spacing.three, alignItems: 'center' },
});
