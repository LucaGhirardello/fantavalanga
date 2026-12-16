// Notifications on the phone apps (L4, lancio di dicembre): Expo's push service, free
// and without a limit per user. The device's Expo token is saved in push_subscriptions
// (column expo_token); the server sends with scripts/push.ts, as for the browsers.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

export type NativePushState = 'unsupported' | 'denied' | 'off' | 'on';

export function nativePushSupported(): boolean {
  return Platform.OS !== 'web' && Device.isDevice;
}

// Shown also while the app is open.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function token(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return null;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

export async function nativePushState(): Promise<NativePushState> {
  if (!nativePushSupported()) return 'unsupported';
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return canAskAgain ? 'off' : 'denied';
  const t = await token().catch(() => null);
  if (!t) return 'off';
  const { data } = await supabase.from('push_subscriptions').select('id').eq('expo_token', t).maybeSingle();
  return data ? 'on' : 'off';
}

/** Asks the permission (the system dialog), then saves this phone's token. */
export async function enableNativePush(): Promise<NativePushState> {
  if (!nativePushSupported()) return 'unsupported';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Avvisi',
      // eslint-disable-next-line import/namespace -- re-exported by expo-notifications (tsc checks it)
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && canAskAgain) ({ status, canAskAgain } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return canAskAgain ? 'off' : 'denied';
  const t = await token();
  if (!t) throw new Error('no push token');
  // One row per phone: replace it if it was already saved (also by another account).
  await supabase.from('push_subscriptions').delete().eq('expo_token', t);
  const saved = await supabase.from('push_subscriptions').insert({ expo_token: t });
  if (saved.error) throw new Error(saved.error.message);
  return 'on';
}

/** The app's page in the phone's settings, where blocked notifications are turned back on. */
export async function openNativePushSettings(): Promise<void> {
  await Linking.openSettings();
}

export async function disableNativePush(): Promise<NativePushState> {
  if (!nativePushSupported()) return 'unsupported';
  const t = await token().catch(() => null);
  if (t) await supabase.from('push_subscriptions').delete().eq('expo_token', t);
  return 'off';
}

/** The page a tapped notification opens (its "url", e.g. "/?cambia=1"). */
export function notificationUrl(response: Notifications.NotificationResponse | null | undefined): string | null {
  const url = response?.notification.request.content.data?.url;
  return typeof url === 'string' && url.startsWith('/') ? url : null;
}
