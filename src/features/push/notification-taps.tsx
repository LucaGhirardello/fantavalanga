import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { notificationUrl } from './push-native';

/** Phone apps: tapping a notification opens its page (e.g. the team editor for "hai ancora il tuo cambio"). */
export function NotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = notificationUrl(response);
    if (url) router.push(url as never);
  }, [response]);
  return null;
}
