// Cloudflare Pages function for fantavalanga.com/app: one link that opens the App Store on
// iPhone, Google Play on Android and the site's page everywhere else (Instagram stories
// take only one link each). Never cached: the answer depends on the phone.
import { appLinkTarget } from '../src/share/store-link';

export function onRequestGet({ request }: { request: Request }): Response {
  const target = new URL(appLinkTarget(request.headers.get('user-agent') ?? ''), request.url);
  return new Response(null, { status: 302, headers: { location: target.toString(), 'cache-control': 'no-store', vary: 'User-Agent' } });
}
