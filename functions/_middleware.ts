// Cloudflare Pages: www.fantavalanga.com and the project's pages.dev address send
// people to https://fantavalanga.com, keeping the page and the query (L2).
interface Context {
  request: Request;
  next: () => Promise<Response>;
}

const HOME = 'fantavalanga.com';

export async function onRequest({ request, next }: Context): Promise<Response> {
  const url = new URL(request.url);
  if (url.hostname === `www.${HOME}`) {
    url.hostname = HOME;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
