import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { PixelCanvas } from '@/components/pixel-canvas';
import { pixelStyles, Skier } from '@/components/pixel';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { useAthletes } from '@/features/athletes/use-athletes';
import { shouldOfferAddToHome } from '@/features/home-screen/add-to-home';
import { shouldAskPush } from '@/features/push/push';
import { drawNight, GATES, NIGHT } from '@/features/pixel/scenes';
import { shareTeamImage, SITE_URL, type ShareFormat } from '@/features/team/share-image';
import { useTeam } from '@/features/team/team-context';

const t = strings.presentation;
// Timeline (about 4 s in all): skiers 0.3–2.4 s, name 2.4–3.4 s, buttons at 3.4 s.
const SKIER_START = 300;
const SKIER_STEP = 350;
const NAME_START = 2400;
const NAME_MS = 1000;
const BUTTONS_AT = 3400;

const lastName = (s: string) => s.split(' ').slice(-1)[0].toUpperCase().slice(0, 9);

/**
 * The team, presented in pixel art when it is saved (A7): night in the mountains,
 * the six skiers enter their gates one at a time, the captain last with the gold
 * helmet, the name types itself, snow confetti. One tap skips to the end.
 */
export default function PresentationScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { state, draft } = useTeam();
  const { athletes } = useAthletes();
  const [elapsed, setElapsed] = useState(reduceMotion ? Infinity : 0);
  const [message, setMessage] = useState<string | null>(null);
  const sceneRef = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const start = Date.now();
    const id = setInterval(() => {
      const e = Date.now() - start;
      setElapsed(e);
      if (e > BUTTONS_AT + 200) clearInterval(id);
    }, 50);
    return () => clearInterval(id);
  }, [reduceMotion]);
  const skip = () => setElapsed(Infinity);

  const byId = useMemo(() => new Map(athletes.map((a) => [a.id, a])), [athletes]);
  const lineup = draft.athleteIds.flatMap((id) => byId.get(id) ?? []);
  const ordered = [...lineup.filter((a) => a.gender === 'F'), ...lineup.filter((a) => a.gender === 'M')];
  // Entry order: everybody in gate order, the captain last.
  const captainIndex = ordered.findIndex((a) => a.id === draft.captainId);
  const entry = ordered.map((_, i) => i).filter((i) => i !== captainIndex);
  if (captainIndex >= 0) entry.push(captainIndex);

  const teamName = state?.team?.name ?? '';
  // Whole-number zoom so the 74x157 scene fills the screen.
  const s = Math.max(1, Math.floor(Math.min(width / NIGHT.width, (height - insets.top - insets.bottom) / NIGHT.height)));
  const sceneW = NIGHT.width * s;
  const sceneH = NIGHT.height * s;
  const spriteZoom = Math.max(1, Math.round(s / 4));

  const typed = Math.max(0, Math.min(teamName.length, Math.floor(((elapsed - NAME_START) / NAME_MS) * teamName.length)));
  const showButtons = elapsed >= BUTTONS_AT;

  // After the first save, iPhone Safari users are offered the Home Screen (E5).
  const done = async () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
    if (await shouldOfferAddToHome()) router.push('/add-to-home');
    // Where notifications work (not iPhone Safari outside the Home Screen), ask once (F1).
    else if (await shouldAskPush()) router.push('/notifications');
  };

  async function share(format: ShareFormat) {
    setMessage(null);
    const text = t.shareText(teamName, `https://${SITE_URL}`);
    try {
      if (Platform.OS === 'web') {
        const how = await shareTeamImage(
          format,
          teamName,
          ordered.map((a) => ({ nation: a.nation, captain: a.id === draft.captainId, label: lastName(a.last_name) })),
          text,
        );
        if (how === 'downloaded') setMessage(t.downloaded);
      } else {
        const uri = await captureRef(sceneRef as unknown as Parameters<typeof captureRef>[0], { format: 'png', quality: 1 });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: text });
      }
    } catch (e) {
      // Closing the share menu is not an error.
      if (e instanceof Error && e.name === 'AbortError') return;
      setMessage(t.shareError);
    }
  }

  return (
    <Pressable style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom }]} onPress={skip} accessibilityHint={showButtons ? undefined : t.skip}>
      <View ref={sceneRef} collapsable={false} style={{ width: sceneW, height: sceneH }}>
        <PixelCanvas width={NIGHT.width} height={NIGHT.height} scale={s} draw={drawNight} />

        <View style={[styles.titleBox, { top: 6 * s }]}>
          {t.title.map((line) => (
            <Text key={line} style={[pixelStyles.font, styles.title, { fontSize: Math.max(8, 2.6 * s), lineHeight: Math.max(12, 4.2 * s) }]}>
              {line}
            </Text>
          ))}
        </View>

        {ordered.map((a, gate) => {
          const order = entry.indexOf(gate);
          const at = SKIER_START + order * SKIER_STEP;
          const [cx, cy] = GATES[gate];
          const captain = a.id === draft.captainId;
          return (
            <GateSkier
              key={a.id}
              visible={elapsed >= at}
              animate={elapsed !== Infinity}
              nation={a.nation}
              captain={captain}
              label={lastName(a.last_name)}
              left={cx * s - (44 * spriteZoom) / 2}
              bottom={(cy + 20) * s}
              s={s}
              zoom={spriteZoom}
            />
          );
        })}

        <Text
          style={[pixelStyles.font, styles.name, { top: 118 * s, fontSize: Math.min(3.2 * s, (sceneW - 24) / Math.max(10, teamName.length)) }]}
          numberOfLines={1}
          accessibilityLabel={teamName}>
          {teamName.toUpperCase().slice(0, elapsed === Infinity ? undefined : typed)}
        </Text>

        {elapsed >= NAME_START && !reduceMotion && <Confetti width={sceneW} height={sceneH} s={s} />}

        {showButtons && (
          <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)} style={[styles.buttons, { bottom: 6 * s, left: 4 * s, right: 4 * s }]}>
            <View style={styles.row}>
              <PixelButton label={`${t.share} · ${t.story}`} onPress={() => share('story')} light />
              <PixelButton label={`${t.share} · ${t.square}`} onPress={() => share('square')} light />
            </View>
            <PixelButton label={t.done} onPress={() => void done()} />
            {message && <ThemedText style={styles.message}>{message}</ThemedText>}
          </Animated.View>
        )}
      </View>
    </Pressable>
  );
}

function GateSkier({ visible, animate, nation, captain, label, left, bottom, s, zoom }: { visible: boolean; animate: boolean; nation: string; captain: boolean; label: string; left: number; bottom: number; s: number; zoom: number }) {
  const drop = useSharedValue(animate ? 1 : 0);
  useEffect(() => {
    // Drops into the gate in 4 jerky steps.
    if (visible) drop.set(animate ? withTiming(0, { duration: 250, easing: (x) => Math.ceil(x * 4) / 4 }) : 0);
  }, [visible, animate, drop]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - drop.value, transform: [{ translateY: -drop.value * 11 * s }] }));
  if (!visible) return null;
  const w = 44 * zoom;
  const h = 56 * zoom;
  return (
    <Animated.View style={[{ position: 'absolute', left, top: bottom - h, width: w, height: h + 5 * s }, style]} accessible accessibilityLabel={`${label}${captain ? `, ${strings.team.captain}` : ''}`}>
      <Skier nation={nation} captain={captain} scale={zoom} />
      {captain && (
        <View style={[styles.cBadge, { width: 3 * s, height: 3 * s, right: -s, top: -s }]}>
          <Text style={[pixelStyles.font, { fontSize: Math.max(6, 1.6 * s), color: '#0E2240' }]}>C</Text>
        </View>
      )}
      <Text style={[pixelStyles.font, styles.tag, { fontSize: Math.max(5, 1.3 * s), top: h + s, left: -4 * s, right: -4 * s }]} numberOfLines={1}>
        {label}
      </Text>
    </Animated.View>
  );
}

const CONFETTI_COLOURS = ['#FFFFFF', '#8FD3F4', '#F2C14E', '#D62839'];

function Confetti({ width, height, s }: { width: number; height: number; s: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 18 }, (_, i) => (
        <Flake key={i} x={(i * 41 * s) % width} delay={(i % 6) * 90} colour={CONFETTI_COLOURS[i % 4]} height={height} size={s} />
      ))}
    </View>
  );
}

function Flake({ x, delay, colour, height, size }: { x: number; delay: number; colour: string; height: number; size: number }) {
  const y = useSharedValue(-10);
  useEffect(() => {
    // 14 steps down the screen, like the prototype.
    y.set(withDelay(delay, withTiming(height, { duration: 1500, easing: (v) => Math.floor(v * 14) / 14 })));
  }, [y, delay, height]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: y.value >= height - 2 ? 0 : 1 }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: 0, width: size, height: size, backgroundColor: colour }, style]} />;
}

function PixelButton({ label, onPress, light }: { label: string; onPress: () => void; light?: boolean }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.pbtn, { backgroundColor: light ? '#FFFFFF' : '#8FD3F4' }]}>
      <Text style={styles.pbtnText}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#0b1430',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBox: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    textAlign: 'center',
  },
  name: {
    position: 'absolute',
    left: 8,
    right: 8,
    textAlign: 'center',
    color: '#0E2240',
  },
  tag: {
    position: 'absolute',
    textAlign: 'center',
    color: '#0E2240',
  },
  cBadge: {
    position: 'absolute',
    backgroundColor: '#F2C14E',
    borderWidth: 2,
    borderColor: '#0E2240',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttons: {
    position: 'absolute',
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  // Buttons in the app's own style (rounded, system font): only the scene is pixel art.
  pbtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pbtnText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
    color: '#0E2240',
    textAlign: 'center',
  },
  message: {
    color: '#0E2240',
    textAlign: 'center',
  },
});
