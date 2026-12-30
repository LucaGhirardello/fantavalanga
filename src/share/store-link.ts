import { STORE_LINKS } from '../constants/site';

/**
 * Where fantavalanga.com/app sends a visitor: one link for the Instagram stories (they
 * take a single link each), the right store on each phone, the site's page elsewhere.
 */
export function appLinkTarget(userAgent: string, links: { ios: string; android: string } = STORE_LINKS): string {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return links.ios || '/scopri';
  if (/Android/i.test(userAgent)) return links.android || '/scopri';
  return '/scopri';
}
