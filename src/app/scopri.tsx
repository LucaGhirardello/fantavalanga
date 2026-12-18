// fantavalanga.com/scopri (02/12, promotion): the first page of a visitor of the site who
// is not signed in (the site's home sends them here; the phone apps keep opening the
// sign-in). In a few seconds: what the game is, how it works, that it is not too late, the
// leagues with friends, and «Gioca gratis». The app-store buttons appear once STORE_LINKS
// (src/constants/site.ts) has the addresses; until then the page says "presto".
import { Redirect, router, type Href } from 'expo-router';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState, type ComponentRef } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { STORE_LINKS } from '@/constants/site';
import { CURRENCY, LEGAL, strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { Illustration } from '@/grafica/illustration';
import { OnScene } from '@/grafica/on-scene';
import { INTRO_SCENE, INTRO_SIX, introCaptain, introCredits, introFall, introSixBackground, introSixSkier } from '@/grafica/scenes';
import { useTheme } from '@/hooks/use-theme';
import { LanguageButton } from '@/i18n/language-button';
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
  [introFall(0.55, strings.fallTags)],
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
  const PICTURES = useMemo(() => pictures(), []);
  const play = () => router.push('/login');
  const go = (href: Href) => () => router.push(href);
  const [tab, setTab] = useState<Tab>('game');

  return (
    <SafeAreaView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.hero}>
            {/* The flag of the language, at the top (Luca, 17/12/2026). */}
            <View style={styles.topBar}>
              <LanguageButton />
            </View>
            <Wordmark size={32} />
            {/* "Come si gioca" in its own tab, not further down the page (Luca, 18/12/2026). */}
            <Tabs tab={tab} onChange={setTab} />
          </View>

          {tab === 'game' ? (
            <>
              <View style={styles.hero}>
                {/* Smaller than the logo and in the system font, not the logo's (Luca, 17/12/2026). */}
                <ThemedText style={[styles.center, styles.headline]} accessibilityRole="header">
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
            </>
          ) : (
            <Steps pictures={PICTURES} />
          )}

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

type Tab = 'game' | 'how';

/** The two tabs of the page: the game in short, and "Come si gioca". */
function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const theme = useTheme();
  const tabs: { key: Tab; label: string }[] = [
    { key: 'game', label: t.gameTab },
    { key: 'how', label: t.howTitle },
  ];
  return (
    <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: theme.backgroundSelected }]}>
      {tabs.map(({ key, label }) => {
        const on = tab === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
            style={[styles.tab, on && { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type={on ? 'smallBold' : 'small'}>{label}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * "Come si gioca" as cards side by side, swiped one at a time, with dots under them
 * (Luca, 17/12/2026: before, one under the other).
 */
function Steps({ pictures }: { pictures: string[][] }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const pictureWidth = Math.max(0, Math.min(300, width - Spacing.four * 2));
  const go = (i: number) => scroller.current?.scrollTo({ x: i * width, animated: true });
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.steps}>
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {t.steps.map((step, i) => (
            <View key={step.title} style={{ width }}>
              <Card style={[styles.step, styles.stepCard]}>
                <View style={[styles.picture, { width: pictureWidth, height: (pictureWidth * INTRO_SCENE.height) / INTRO_SCENE.width }]}>
                  {pictures[i].map((xml, k) => (
                    <Illustration key={k} xml={xml} style={StyleSheet.absoluteFill} />
                  ))}
                </View>
                <ThemedText type="smallBold" style={styles.center}>
                  {`${i + 1}. ${step.title}`}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                  {step.text}
                </ThemedText>
              </Card>
            </View>
          ))}
        </ScrollView>
      )}
      <View style={styles.dots}>
        {t.steps.map((step, i) => (
          <Pressable
            key={step.title}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1}/${t.steps.length}`}
            hitSlop={8}
            onPress={() => go(i)}
            style={[styles.dot, { backgroundColor: i === page ? theme.ice : 'rgba(255, 255, 255, 0.4)' }, i === page && styles.dotOn]}
          />
        ))}
      </View>
    </View>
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
  hero: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.two },
  topBar: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'flex-end' },
  tabs: { alignSelf: 'stretch', flexDirection: 'row', padding: Spacing.half, borderRadius: Radius.small },
  tab: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.small - 2 },
  headline: { fontSize: 21, lineHeight: 28, fontWeight: 600 },
  steps: { gap: Spacing.three },
  stepCard: { flex: 1, marginHorizontal: Spacing.one },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.two },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { width: 22 },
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
