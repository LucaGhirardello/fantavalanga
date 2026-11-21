// The public address of the site, in one place (L2). It becomes https://fantavalanga.com
// when the domain is live: change DEFAULT here (or set EXPO_PUBLIC_SITE_URL at build time).
const DEFAULT = 'https://fantavalanga.expo.app';

export const SITE_ORIGIN = (process.env.EXPO_PUBLIC_SITE_URL || DEFAULT).replace(/\/$/, '');
/** Without "https://", for texts and pictures ("fantavalanga.com"). */
export const SITE_HOST = SITE_ORIGIN.replace(/^https?:\/\//, '');
