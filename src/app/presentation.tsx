import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { useAthletes } from '@/features/athletes/use-athletes';
import { shouldOfferAddToHome } from '@/features/home-screen/add-to-home';
import { shouldAskPush } from '@/features/push/push';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { shareTeamImage, SITE_URL, type ShareFormat } from '@/features/team/share-image';
import { useTeam } from '@/features/team/team-context';
import { Illustration } from '@/grafica/illustration';
import { SUNSET, sunsetBackground, sunsetSkier } from '@/grafica/scenes';

const t = strings.presentation;
// Timeline (about 4 s in all): skiers 0.3–2.6 s, name from 2.6 s, snow from 3.2 s, buttons at 3.4 s.
const SKIER_START = 300;
const SKIER_STEP = 380;
const NAME_START = 2600;
const LETTER_MS = 60;
const SNOW_AT = 3200;
const BUTTONS_AT = 3400;
const BACKGROUNDS = { bottom: sunsetBackground('bottom'), slice: sunsetBackground('slice') } as const;
// The skiers glide in from the left with a little overshoot, like the prototype.
const ENTER = Easing.bezier(0.2, 0.9, 0.3, 1.2);

/**
 * The team presented at sunset when it is saved (SPEC 5b, A7 of 16/11): pink sky,
 * six start gates; the six skiers glide in one at a time in the starting position
 * with their nation's colours, the captain last with the "C"; the name types
 * itself and snow falls. One tap skips to the end.
 */
export default function PresentationScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { state, draft, photoUrl } = useTeam();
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
  // Tall phones: the whole width of the scene, stuck to the bottom; wide screens: cover.
  const fit = height / width > SUNSET.height / SUNSET.width ? 'bottom' : 'slice';
  // Scene units → points.
  const k = fit === 'bottom' ? width / SUNSET.width : Math.max(width / SUNSET.width, height / SUNSET.height);
  const typed = elapsed === Infinity ? teamName.length : Math.max(0, Math.min(teamName.length, Math.floor((elapsed - NAME_START) / LETTER_MS)));
  const showButtons = elapsed >= BUTTONS_AT;

  // After the first save, iPhone Safari users are offered the Home Screen (E5), others the notifications (F1).
  const done = async () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
    if (await shouldOfferAddToHome()) router.push('/add-to-home');
    else if (await shouldAskPush()) router.push('/notifications');
  };

  async function share(format: ShareFormat) {
    setMessage(null);
    const text = t.shareText(teamName, `https://${SITE_URL}`);
    try {
      if (Platform.OS === 'web') {
        const skiers = ordered.map((a) => ({ nation: a.nation, gender: a.gender as 'M' | 'F', captain: a.id === draft.captainId }));
        const how = await shareTeamImage(format, teamName, skiers, photoUrl, text);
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
    <Pressable style={styles.fill} onPress={skip} accessibilityHint={showButtons ? undefined : t.skip}>
      <View ref={sceneRef} collapsable={false} style={StyleSheet.absoluteFill}>
        <Illustration xml={BACKGROUNDS[fit]} style={StyleSheet.absoluteFill} accessibilityLabel={t.sceneLabel} />
        {ordered.map((a, gate) => (
          <GateSkier
            key={a.id}
            gate={gate}
            at={SKIER_START + entry.indexOf(gate) * SKIER_STEP}
            elapsed={elapsed}
            gender={a.gender as 'M' | 'F'}
            nation={a.nation}
            captain={a.id === draft.captainId}
            name={`${a.first_name} ${a.last_name}`}
            k={k}
            fit={fit}
          />
        ))}

        <View style={[styles.top, { top: insets.top + height * 0.12 }]}>
          <TeamPhoto url={photoUrl} name={teamName} size={72} ring="#FFFFFF" />
          <Text style={styles.kicker}>{t.kicker}</Text>
          <Text style={styles.name} numberOfLines={2} accessibilityLabel={teamName}>
            {teamName.slice(0, typed)}
          </Text>
        </View>

        {elapsed >= SNOW_AT && !reduceMotion && <Snow width={width} height={height} />}
      </View>

      {showButtons && (
        <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)} style={[styles.buttons, { bottom: insets.bottom + 20 }]}>
          <View style={styles.row}>
            <ShareButton label={`${t.share} · ${t.story}`} onPress={() => share('story')} />
            <ShareButton label={`${t.share} · ${t.square}`} onPress={() => share('square')} />
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel={t.done} onPress={() => void done()} style={[styles.button, styles.done]}>
            <Text style={[styles.buttonText, styles.doneText]}>{t.done}</Text>
          </PressableScale>
          {message && <ThemedText style={styles.message}>{message}</ThemedText>}
        </Animated.View>
      )}
    </Pressable>
  );
}

interface GateSkierProps {
  gate: number;
  at: number;
  elapsed: number;
  gender: 'M' | 'F';
  nation: string;
  captain: boolean;
  name: string;
  /** Scene units → points. */
  k: number;
  fit: 'bottom' | 'slice';
}

/** One skier gliding into their gate (0.45 s), on a layer of the same size as the scene. */
function GateSkier({ gate, at, elapsed, gender, nation, captain, name, k, fit }: GateSkierProps) {
  const xml = useMemo(() => sunsetSkier(gate, { gender, nation, captain }, fit), [gate, gender, nation, captain, fit]);
  const visible = elapsed >= at;
  const p = useSharedValue(elapsed === Infinity ? 1 : 0);
  useEffect(() => {
    if (elapsed === Infinity) p.set(1);
    else if (visible) p.set(withTiming(1, { duration: 450, easing: ENTER }));
  }, [visible, elapsed, p]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.6), transform: [{ translateX: (1 - p.value) * -50 * k }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} accessible accessibilityLabel={`${name}${captain ? `, ${strings.team.captain}` : ''}`}>
      <Illustration xml={xml} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function ShareButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.button, styles.flex, styles.shareButton]}>
      <Text style={styles.buttonText}>{label}</Text>
    </PressableScale>
  );
}

/** Snow confetti falling over the scene. */
function Snow({ width, height }: { width: number; height: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 40 }, (_, i) => (
        <Flake key={i} x={(i * 61) % width} delay={(i % 10) * 120} duration={2500 + (i % 5) * 400} size={2 + (i % 3) * 1.4} height={height} />
      ))}
    </View>
  );
}

function Flake({ x, delay, duration, size, height }: { x: number; delay: number; duration: number; size: number; height: number }) {
  const y = useSharedValue(-20);
  useEffect(() => {
    y.set(withDelay(delay, withTiming(height + 20, { duration, easing: Easing.linear })));
  }, [y, delay, duration, height]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.flake, { left: x, width: size * 2, height: size * 2, borderRadius: size }, style]} />;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#2B2F6E',
  },
  top: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    gap: 8,
  },
  kicker: {
    color: '#FFFFFF',
    opacity: 0.85,
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: 1.6,
    marginTop: 4,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 36,
    fontWeight: 800,
    textAlign: 'center',
    minHeight: 36,
    textShadowColor: 'rgba(43, 47, 110, 0.35)',
    textShadowRadius: 10,
  },
  buttons: {
    position: 'absolute',
    left: 16,
    right: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
  button: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  shareButton: {
    backgroundColor: '#FFFFFF',
  },
  done: {
    backgroundColor: '#C6729A',
  },
  buttonText: {
    color: '#0E2240',
    fontSize: 15,
    fontWeight: 700,
    textAlign: 'center',
  },
  doneText: {
    color: '#FFFFFF',
  },
  message: {
    color: '#0E2240',
    textAlign: 'center',
  },
  flake: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#FFFFFF',
    opacity: 0.9,
  },
});
