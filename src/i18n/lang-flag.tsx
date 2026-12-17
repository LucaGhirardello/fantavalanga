import { StyleSheet, View } from 'react-native';

import { Flag } from '@/components/flag';

import type { Lang } from './locale';

/** The flag shown for each language (17/12/2026). Ladin has its own: blue, white, green. */
const NATION: Record<Exclude<Lang, 'lld'>, string> = { it: 'ITA', de: 'GER', fr: 'FRA', sl: 'SLO', en: 'GBR' };

const LADIN = ['#1F5FAD', '#FFFFFF', '#2E8B3D'];

export function LangFlag({ lang, size = 24 }: { lang: Lang; size?: number }) {
  if (lang !== 'lld') return <Flag nation={NATION[lang]} size={size} />;
  return (
    <View style={[styles.round, { width: size, height: size, borderRadius: size / 2 }]}>
      {LADIN.map((color) => (
        <View key={color} style={[styles.stripe, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  round: { overflow: 'hidden' },
  stripe: { flex: 1 },
});
