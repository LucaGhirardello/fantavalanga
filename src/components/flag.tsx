import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FLAGS } from '@/constants/flags.generated';

/** The round flag of a FIS nation code; the code itself when there is no flag file. */
export function Flag({ nation, size = 24 }: { nation?: string; size?: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  const flag = nation ? FLAGS[nation] : undefined;
  if (!flag) {
    return (
      <View style={[styles.empty, box]} accessibilityLabel={nation}>
        {nation ? (
          <ThemedText style={[styles.code, { fontSize: size * 0.32, lineHeight: size * 0.4 }]} numberOfLines={1}>
            {nation}
          </ThemedText>
        ) : null}
      </View>
    );
  }
  return <Image source={flag} style={[styles.flag, box]} contentFit="cover" accessibilityLabel={nation} />;
}

const styles = StyleSheet.create({
  flag: { overflow: 'hidden' },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.18)' },
  code: { fontWeight: 700 },
});
