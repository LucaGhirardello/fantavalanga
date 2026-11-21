// Errors of the app on web, iPhone and Android (L4, Sentry Developer plan, free).
// Off until the DSN is set (EXPO_PUBLIC_SENTRY_DSN, from the GitHub secret SENTRY_DSN).
// No personal data: no email, no IP address, only the user id; sign-in tokens that can
// appear in addresses (the email link) are blanked before anything is sent.
import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';
export const sentryOn = dsn.length > 0;

/** Blanks sign-in tokens and email addresses in any text. */
export function scrub(text: string): string {
  return text
    .replace(/(access_token|refresh_token|code|token|provider_token)=[^&#\s"']+/gi, '$1=[removed]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]');
}

function scrubDeep<T>(value: T): T {
  if (typeof value === 'string') return scrub(value) as T;
  if (Array.isArray(value)) return value.map(scrubDeep) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubDeep(v)])) as T;
  }
  return value;
}

if (sentryOn) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    // Errors only: no performance tracing (it would use the free quota fast).
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.user) event.user = { id: event.user.id };
      if (event.request) event.request = scrubDeep(event.request);
      if (event.exception) event.exception = scrubDeep(event.exception);
      if (event.message) event.message = scrub(event.message);
      return event;
    },
    beforeBreadcrumb(crumb) {
      return scrubDeep(crumb);
    },
  });
}

/** Who is signed in: only the id, never the email. */
export function setSentryUser(id: string | null) {
  if (sentryOn) Sentry.setUser(id ? { id } : null);
}

export { Sentry };
