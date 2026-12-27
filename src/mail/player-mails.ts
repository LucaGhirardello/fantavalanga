// The two automatic emails to new players (Luca, 27/12/2026): "make your team" and "create a
// league". Pure: texts in, message out. Who gets them: public.due_player_mails(); sending:
// scripts/player-mails.ts. The animations are GIFs in public/mail (email apps play no SVG or
// video; some Outlook versions show only the first frame, which stands on its own).

import { SITE_ORIGIN } from '@/constants/site';
import { strings } from '@/constants/strings';

export type PlayerMailKind = 'team' | 'league';

const t = strings.playerMails;
const LOOK = {
  team: { picture: 'cancelletto.gif', title: 'titolo-squadra.png', path: '/' },
  league: { picture: 'seggiovia.gif', title: 'titolo-lega.png', path: '/leagues' },
} as const;

/** Only by day (Italian time): from 9:00 to 19:59. */
export function isMailHour(ms: number): boolean {
  const hour = Number(new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false })) % 24;
  return hour >= 9 && hour < 20;
}

export const stopLink = (token: string) => `${SITE_ORIGIN}/stop-mail?t=${encodeURIComponent(token)}`;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function playerMail(kind: PlayerMailKind, token: string, images = `${SITE_ORIGIN}/mail`) {
  const text = t[kind];
  const look = LOOK[kind];
  const link = `${SITE_ORIGIN}${look.path}`;
  const stop = stopLink(token);
  const p = text.body.map((line) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#E6EEF9">${escape(line)}</p>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(text.subject)}</title></head>
<body style="margin:0;padding:0;background:#0E2240">
<div style="display:none;max-height:0;overflow:hidden">${escape(text.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0E2240" style="background:#0E2240;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif"><tr><td align="center" style="padding:22px 14px 26px">
<img src="${images}/nome.png" alt="${escape(strings.appName)}" height="34" style="display:block;height:34px;margin:0 auto 16px;border:0;color:#FFFFFF">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" bgcolor="#1B3460" style="width:100%;max-width:480px;background:#1B3460;border-radius:18px;overflow:hidden"><tr><td>
<a href="${link}"><img src="${images}/${look.picture}" alt="${escape(text.pictureAlt)}" width="480" style="display:block;width:100%;height:auto;border:0;color:#FFFFFF"></a></td></tr>
<tr><td align="center" style="padding:24px 24px 28px;text-align:center">
<img src="${images}/${look.title}" alt="${escape(text.subject)}" width="370" style="display:block;width:100%;max-width:370px;height:auto;margin:0 auto 14px;border:0;color:#FFFFFF;font-size:26px;font-weight:700">
${p}
<p style="margin:22px 0 20px"><a href="${link}" style="display:inline-block;background:#FFFFFF;color:#0E2240;text-decoration:none;font-weight:700;font-size:17px;padding:15px 30px;border-radius:999px">${escape(text.button)}</a></p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#C9D6EA">${escape(text.note)}</p></td></tr></table>
<p style="margin:18px auto 0;max-width:440px;font-size:13px;line-height:1.55;color:#A9BAD6;text-align:center">${escape(t.why)}<br><a href="${stop}" style="color:#A9BAD6">${escape(t.stop)}</a> &nbsp;·&nbsp; <a href="${SITE_ORIGIN}/privacy" style="color:#A9BAD6">${escape(strings.legal.privacyLink)}</a></p>
</td></tr></table></body></html>`;
  const plain = [...text.body, `${text.button}: ${link}`, text.note, '--', t.why, `${t.stop}: ${stop}`, `${strings.legal.privacyLink}: ${SITE_ORIGIN}/privacy`].join('\n\n');
  return { subject: text.subject, html, text: plain, stop };
}

/** The same invitation as a notification, for players who allowed them. */
export const playerPush = (kind: PlayerMailKind) => ({ title: t[kind].pushTitle, body: t[kind].pushBody, url: LOOK[kind].path });
