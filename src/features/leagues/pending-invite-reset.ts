import AsyncStorage from '@react-native-async-storage/async-storage';

/** Forgets an invite code kept on this device (used by the "try from scratch" page). */
export async function clearPendingInvite() {
  try {
    await AsyncStorage.removeItem('skigame.pendingInvite');
  } catch {
    // nothing stored or storage not available
  }
}
