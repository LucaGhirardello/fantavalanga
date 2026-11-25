import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// "Aggiungi alla schermata Home" (SPEC 5b, E5): offered once, after the first
// team save, only in Safari on iPhone and only if the app is not there already.

const KEY = 'skigame.addToHomeOffered';

/** iPhone Safari (not Chrome or Firefox for iOS, not inside another app). */
export function isIphoneSafari(userAgent: string): boolean {
  return /iPhone|iPod/.test(userAgent) && /Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram/.test(userAgent);
}

/** On the website, in a phone's browser tab (not the phone apps, not already opened from the Home Screen). */
export function canAddToHome(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  if (!/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) return false;
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  return !standalone;
}

/** Android: Chrome's own steps ("⋮" menu), not the iPhone ones. */
export function isAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

export async function shouldOfferAddToHome(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  if (standalone || !isIphoneSafari(navigator.userAgent)) return false;
  try {
    return (await AsyncStorage.getItem(KEY)) !== '1';
  } catch {
    return false;
  }
}

export function markAddToHomeOffered() {
  AsyncStorage.setItem(KEY, '1').catch(() => {});
}
