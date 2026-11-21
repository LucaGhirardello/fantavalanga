// Cloudflare Pages function for /join?code=… (D4): the static invite page, with the
// league's name and number of teams in the link preview (WhatsApp, Telegram…).
// SUPABASE_URL and SUPABASE_KEY (the public, publishable key) are set as variables of
// the Pages project by the deploy workflow. Any problem: the static page as it is.
import { APP_NAME } from '../src/constants/strings';
import { cleanInviteCode, invitePreviewText, type LeaguePreview } from '../src/share/invite-preview';

interface Env {
  SUPABASE_URL?: string;
  SUPABASE_KEY?: string;
}

interface Context {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}

declare const HTMLRewriter: {
  new (): {
    on(selector: string, handler: { element(el: { setAttribute(name: string, value: string): void }): void }): ReturnType<typeof makeRewriter>;
    transform(response: Response): Response;
  };
};
const makeRewriter = () => new HTMLRewriter();

export async function onRequestGet({ request, env, next }: Context): Promise<Response> {
  const page = await next();
  const code = cleanInviteCode(new URL(request.url).searchParams.get('code'));
  if (!code || !env.SUPABASE_URL || !env.SUPABASE_KEY) return page;
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/league_invite_preview`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ p_code: code }),
    });
    if (!res.ok) return page;
    const text = invitePreviewText(APP_NAME, (await res.json()) as LeaguePreview | null);
    if (!text) return page;
    const out = makeRewriter()
      .on('meta[property="og:title"]', { element: (el) => el.setAttribute('content', text.title) })
      .on('meta[property="og:description"]', { element: (el) => el.setAttribute('content', text.description) })
      .transform(page);
    const headers = new Headers(out.headers);
    // The same invite asked again within 5 minutes does not query the database.
    headers.set('cache-control', 'public, max-age=300');
    return new Response(out.body, { status: out.status, headers });
  } catch {
    return page;
  }
}
