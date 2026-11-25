import AsyncStorage from '@react-native-async-storage/async-storage';

// An invite link opened before signing in or creating a team: the code is kept on
// the device and used as soon as the team exists (Leghe tab).
const KEY = 'skigame.pendingInvite';

export async function savePendingInvite(code: string) {
  try {
    await AsyncStorage.setItem(KEY, code);
  } catch {
    // Storage not available (private window): the friend can type the code.
  }
}

export async function takePendingInvite(): Promise<string | null> {
  try {
    const code = await AsyncStorage.getItem(KEY);
    if (code) await AsyncStorage.removeItem(KEY);
    return code;
  } catch {
    return null;
  }
}

/** The kept code, without forgetting it (after signing in: back to the invite page). */
export async function peekPendingInvite(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export async function hasPendingInvite(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) !== null;
  } catch {
    return false;
  }
}
