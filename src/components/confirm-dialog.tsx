import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';

interface Props {
  visible: boolean;
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * "Are you sure?" in the middle of the screen, as Apple's alerts: a title, a short text and
 * two buttons, the main one first. Tapping outside cancels. Works the same on the web.
 */
export function ConfirmDialog({ visible, title, text, confirm, cancel, busy, onConfirm, onCancel }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel={cancel} style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
          <ThemedText type="small" style={styles.text}>
            {text}
          </ThemedText>
          <View style={styles.buttons}>
            <Button label={confirm} onPress={onConfirm} loading={busy} />
            <Button label={cancel} variant="secondary" onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
    backgroundColor: '#16325C',
  },
  title: {
    color: '#FFFFFF',
    textAlign: 'center',
  },
  text: {
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
  },
  buttons: {
    gap: Spacing.two,
  },
});
