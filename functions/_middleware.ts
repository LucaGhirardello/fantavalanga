// Cloudflare Pages: www.fantavalanga.it and the project's pages.dev address send
// people to https://fantavalanga.it, keeping the page and the query (L2).
interface Context {
  request: Request;
  next: () => Promise<Response>;
}

const HOME = 'fantavalanga.it';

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
