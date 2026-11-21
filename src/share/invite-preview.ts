// Text of the link preview of a league invite (D4), used by the Cloudflare Pages
// function functions/join.ts. No imports: it runs at Cloudflare, outside the app.

export interface LeaguePreview {
  name: string;
  members: number;
  closed: boolean;
}

/** Title and description shown by WhatsApp, Telegram… for /join?code=… */
export function invitePreviewText(appName: string, league: LeaguePreview | null): { title: string; description: string } | null {
  if (!league || league.closed) return null;
  const teams = league.members === 1 ? '1 squadra' : `${league.members} squadre`;
  return {
    title: `Entra nella lega «${league.name}» su ${appName}!`,
    description: `${teams} già dentro. Il fantasy game gratuito della Coppa del Mondo di sci alpino: scegli 6 sciatori e sfida gli amici.`,
  };
}

/** Only letters and digits, upper case (as the database does). */
export function cleanInviteCode(code: string | null): string | null {
  const clean = (code ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.length >= 4 && clean.length <= 12 ? clean : null;
}
