// Obvious typos in the domain of an email address, before the sign-in code is sent
// (24/12/2026: an address at "gmail.coml" was accepted and the code went nowhere).
// It only suggests: the person can always say that the address is right.

/** The mail services of our players. A domain in this list is never questioned. */
const KNOWN = [
  'gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com',
  'outlook.com', 'outlook.it', 'outlook.de', 'outlook.fr', 'hotmail.com', 'hotmail.it', 'hotmail.de', 'hotmail.fr', 'live.com', 'live.it', 'msn.com',
  'yahoo.com', 'yahoo.it', 'yahoo.de', 'yahoo.fr', 'ymail.com', 'mail.com', 'email.com', 'email.it',
  'libero.it', 'virgilio.it', 'alice.it', 'tim.it', 'tin.it', 'tiscali.it', 'fastwebnet.it', 'inwind.it', 'iol.it', 'aruba.it', 'pec.it', 'rolmail.net', 'dnet.it',
  'gmx.de', 'gmx.at', 'gmx.ch', 'gmx.net', 'gmx.com', 'web.de', 't-online.de', 'freenet.de', 'bluewin.ch',
  'orange.fr', 'free.fr', 'laposte.net', 'wanadoo.fr', 'sfr.fr', 'siol.net', 'proton.me', 'protonmail.com',
];
const KNOWN_SET = new Set(KNOWN);

/** Shorter names are one letter away from too many real ones (me.com, tim.it, web.de…). */
const MIN_LENGTH = 8;

/** Domains that do not give mailboxes, with the one people mean. */
const MEANT: Record<string, string> = { 'gmail.it': 'gmail.com', 'gmail.de': 'gmail.com', 'gmail.fr': 'gmail.com', 'icloud.it': 'icloud.com' };

/** Endings that do not exist, for any domain. */
const WRONG_ENDING = /\.(con|comm|coml|cmo|ocm|vom|xom)$/;

/** True when one letter was added, missed, changed or swapped with the next one. */
export function oneTypoApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (restA.slice(1) === restB || restB.slice(1) === restA || restA.slice(1) === restB.slice(1)) return true;
  return restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
}

/** The address the person probably meant, or null when nothing looks wrong. */
export function suggestEmail(email: string): string | null {
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase();
  if (KNOWN_SET.has(domain)) return null;
  const meant =
    MEANT[domain] ??
    KNOWN.find((k) => k.length >= MIN_LENGTH && oneTypoApart(domain, k)) ??
    (WRONG_ENDING.test(domain) ? domain.replace(WRONG_ENDING, '.com') : null);
  return meant ? `${email.slice(0, at)}@${meant}` : null;
}
