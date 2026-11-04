import { ActivityIndicator, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/** Scrollable page with the content centered and limited in width. */
export function Screen({ children, contentContainerStyle, ...rest }: ScrollViewProps) {
  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, contentContainerStyle]} {...rest}>
        {children}
      </ScrollView>
    </ThemedView>
  );
}

/** Full-page message (or spinner when no text is given). */
export function Message({ text, children }: { text?: string; children?: React.ReactNode }) {
  return (
    <ThemedView style={[styles.container, styles.center]}>
      <View style={styles.message}>
        {text ? <ThemedText>{text}</ThemedText> : <ActivityIndicator />}
        {children}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  message: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
