// Light haptic feedback, as Apple's guidelines suggest for meaningful moments (picking an
// athlete, choosing the captain, a save). On the phone app: the Taptic Engine (expo-haptics).
// In the browser: a 10 ms vibration where supported (Android); iPhone Safari has none.

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const vibrate = (ms: number | number[]) => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
};

/** A small tap: something was added, removed or toggled. */
export function tapHaptic() {
  if (Platform.OS === 'web') return vibrate(8);
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** An athlete picked for the team (P6, 23/11): a short buzz that is clearly felt. */
export function pickHaptic() {
  if (Platform.OS === 'web') return vibrate(20);
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** A choice among options changed (segments, the captain). */
export function selectionHaptic() {
  if (Platform.OS === 'web') return vibrate(5);
  void Haptics.selectionAsync();
}

/** Something went well (the team was saved). */
export function successHaptic() {
  if (Platform.OS === 'web') return vibrate([8, 60, 12]);
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Something was refused (over budget, the server said no). */
export function errorHaptic() {
  if (Platform.OS === 'web') return vibrate([20, 40, 20]);
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
