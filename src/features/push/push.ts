// Push notifications in the browser (SPEC 5b, F1): permission, subscription,
// preferences. Web only for now (the phone apps will use their own system).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import type { PushPrefs } from '@/push/plan';

import { disableNativePush, enableNativePush, nativePushState, nativePushSupported, openNativePushSettings } from './push-native';

export { openNativePushSettings };

const ASKED_KEY = 'skigame.pushAsked';
/** Set when the user turns the notifications off here: then they are never turned on by themselves. */
const OFF_KEY = 'skigame.pushOff';
export const DEFAULT_PREFS: PushPrefs = { lock: true, results: true, start: false };

export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

/** Browsers with web push (on iPhone only when the app is on the Home Screen). */
function webPushSupported(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Web push in the browsers, Expo notifications in the phone apps (L4). */
export function pushSupported(): boolean {
  return webPushSupported() || nativePushSupported();
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration('/')) ?? navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

export async function pushState(): Promise<PushState> {
  if (nativePushSupported()) return nativePushState();
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

/** "BAJ_nF…" (base64url) → bytes, as the browser wants the server key. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Asks the permission (must follow a tap), subscribes this device and saves it. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  markPushAsked();
  AsyncStorage.removeItem(OFF_KEY).catch(() => {});
  if (nativePushSupported()) return enableNativePush();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const { data: key, error } = await supabase.rpc('push_public_key');
  if (error || !key) throw new Error(error?.message ?? 'no key');
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const json = sub.toJSON();
  // One row per device: replace it if it was already saved.
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  const saved = await supabase.from('push_subscriptions').insert({ endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' });
  if (saved.error) throw new Error(saved.error.message);
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  AsyncStorage.setItem(OFF_KEY, '1').catch(() => {});
  if (nativePushSupported()) return disableNativePush();
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
  return 'off';
}

export async function loadPrefs(): Promise<PushPrefs> {
  const { data } = await supabase.from('push_prefs').select('lock, results, start').maybeSingle();
  return data ?? DEFAULT_PREFS;
}

export async function savePrefs(prefs: PushPrefs) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('not_authenticated');
  const { error } = await supabase.from('push_prefs').upsert({ user_id: userId, ...prefs, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

/** After the first team save: ask once, where push works and nothing was decided yet. */
export async function shouldAskPush(): Promise<boolean> {
  if (!webPushSupported() || Notification.permission !== 'default') return false;
  try {
    return (await AsyncStorage.getItem(ASKED_KEY)) !== '1';
  } catch {
    return false;
  }
}

export function markPushAsked() {
  AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});
}

/**
 * Notifications on by default (Luca, 21/11: without them the game is easy to forget).
 * Browsers turn them on only with the person's "Allow", asked after a tap: so, once the
 * team exists, the first tap anywhere asks for it; if it was already allowed, this
 * device is subscribed silently. Never again after "Disattiva" or a refusal.
 */
export async function autoEnablePush(): Promise<() => void> {
  const none = () => {};
  if (!pushSupported()) return none;
  const off = await AsyncStorage.getItem(OFF_KEY).catch(() => null);
  // Phone apps: the system asks once by itself (once the team exists); then silently.
  if (nativePushSupported()) {
    if (off === '1') return none;
    const state = await nativePushState().catch(() => 'off' as const);
    const asked = (await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === '1';
    if (state === 'off' && !asked) {
      markPushAsked();
      await enableNativePush().catch(() => {});
    } else if (state === 'off') {
      // Allowed in the past (e.g. after reinstalling): save the token again, no dialog.
      const { status } = await import('expo-notifications').then((n) => n.getPermissionsAsync());
      if (status === 'granted') await enableNativePush().catch(() => {});
    }
    return none;
  }
  if (off === '1' || Notification.permission === 'denied') return none;
  if (Notification.permission === 'granted') {
    if ((await pushState()) !== 'on') await enablePush().catch(() => {});
    return none;
  }
  if ((await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === '1') return none;
  const ask = () => void enablePush().catch(() => {});
  window.addEventListener('pointerup', ask, { once: true });
  return () => window.removeEventListener('pointerup', ask);
}
