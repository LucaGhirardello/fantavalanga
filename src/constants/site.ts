// The public address of the site, in one place (L2): fantavalanga.com since 22/11/2026
// (fantavalanga.expo.app now only sends people here). EXPO_PUBLIC_SITE_URL can override it.
const DEFAULT = 'https://fantavalanga.com';

export const SITE_ORIGIN = (process.env.EXPO_PUBLIC_SITE_URL || DEFAULT).replace(/\/$/, '');
/** Without "https://", for texts and pictures ("fantavalanga.com"). */
export const SITE_HOST = SITE_ORIGIN.replace(/^https?:\/\//, '');
