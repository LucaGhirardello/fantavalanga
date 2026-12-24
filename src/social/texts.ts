// Italian texts of the social kits: captions for Instagram, Facebook and WhatsApp, the
// picture's description (alt text) and when to post. Pure, tested in texts.test.ts.
import type { KitRace, KitRound } from './plan';

export const SITE = 'fantavalanga.com';
export const PLAY_URL = 'https://fantavalanga.com/scopri';

export type KitAthlete = { name: string; nation: string; gender?: 'M' | 'F' };
export type PreviewData = {
  round: KitRound;
  races: KitRace[];
  /** Most chosen athletes in the last locked round, share of teams 0–1. */
  picks: (KitAthlete & { share: number })[];
  /** Best points per snowflake (price) this season. */
  bargains: (KitAthlete & { price: number; points: number })[];
  teams: number;
};
export type RaceSummary = {
  race: KitRace;
  podium: KitAthlete[];
  topScorers: (KitAthlete & { points: number })[];
  /** Share of teams (0–1) that had the winner in their lineup; null when unknown. */
  winnerShare: number | null;
};
export type ResultsData = {
  date: string;
  round: KitRound;
  races: RaceSummary[];
  roundStats: { teams: number; best: number; average: number } | null;
};
export type KitTexts = {
  title: string;
  instagram: string;
  facebook: string;
  whatsapp: string;
  alt: string;
  when: string;
};

const DISCIPLINE: Record<KitRace['discipline'], string> = { SL: 'Slalom', GS: 'Gigante', SG: 'SuperG', DH: 'Discesa' };
const GENDER: Record<KitRace['gender'], string> = { M: 'maschile', F: 'femminile' };

export function raceName(r: Pick<KitRace, 'discipline' | 'gender'>): string {
  return `${DISCIPLINE[r.discipline]} ${GENDER[r.gender]}`;
}

const rome = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', ...opts });

/** "venerdì 15 gennaio" from a YYYY-MM-DD date. */
export function longDay(day: string): string {
  return rome({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00Z`));
}

/** "ven 15/01" from a YYYY-MM-DD date. */
export function shortDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const wd = rome({ weekday: 'short' }).format(d).replace('.', '');
  return `${wd} ${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/** "venerdì 15 gennaio, ore 10:00" in Italian time. */
export function lockText(lockAt: string): string {
  const at = new Date(lockAt);
  const day = rome({ weekday: 'long', day: 'numeric', month: 'long' }).format(at);
  const time = rome({ hour: '2-digit', minute: '2-digit', hour12: false }).format(at);
  return `${day}, ore ${time}`;
}

/** "15–17 gennaio" or "28 dicembre" or "30 gennaio – 1 febbraio". */
export function dateRange(from: string, to: string): string {
  const f = new Date(`${from}T12:00:00Z`), t = new Date(`${to}T12:00:00Z`);
  const dm = rome({ day: 'numeric', month: 'long' });
  if (from === to) return dm.format(f);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${rome({ day: 'numeric' }).format(f)}–${dm.format(t)}`;
  return `${dm.format(f)} – ${dm.format(t)}`;
}

export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** "Nessuno aveva il vincitore in squadra" or "Il vincitore era nel 25% delle squadre". */
export function winnerShareText(share: number): string {
  if (share === 0) return 'Nessuno aveva il vincitore in squadra';
  const p = Math.round(share * 100);
  if (p === 0) return "Il vincitore era in meno dell'1% delle squadre";
  // "nell'" before numbers read with a vowel: uno, otto, undici, ottanta…
  const vowel = p === 1 || p === 8 || p === 11 || (p >= 80 && p < 90);
  return `Il vincitore era ${vowel ? "nell'" : 'nel '}${p}% delle squadre`;
}

/** Hashtags of the places, e.g. #Cortina, #KranjskaGora (letters and digits only). */
export function placeTags(races: Pick<KitRace, 'location'>[]): string[] {
  const tags = new Set<string>();
  for (const r of races) {
    const first = r.location.split(/[,(]/)[0];
    const tag = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '');
    if (tag) tags.add(`#${tag}`);
  }
  return [...tags];
}

const BASE_TAGS = ['#FantaValanga', '#sci', '#scialpino', '#CoppaDelMondo', '#fantasy'];

function hashtags(races: KitRace[], extra: string[] = []): string {
  return [...BASE_TAGS, ...extra, ...placeTags(races)].join(' ');
}

function special(races: KitRace[]): string[] {
  const tags: string[] = [];
  if (races.some((r) => r.is_world_champs)) tags.push('#Mondiali');
  if (races.some((r) => r.is_finals)) tags.push('#Finali');
  return tags;
}

/** One line per race: "ven 15/01 · Cortina d'Ampezzo · Discesa femminile". */
export function raceLines(races: KitRace[]): string[] {
  return races.map((r) => `${shortDay(r.race_date)} · ${r.location} · ${raceName(r)}`);
}

export function previewTexts(d: PreviewData): KitTexts {
  const { round, races } = d;
  const lock = round.lock_at ? lockText(round.lock_at) : longDay(round.start_date);
  const range = dateRange(round.start_date, round.end_date);
  const worlds = races.some((r) => r.is_world_champs);
  const finals = races.some((r) => r.is_finals);
  const headline = worlds
    ? `Mondiali: giornata ${round.number} del FantaValanga`
    : finals
      ? `Finali di Coppa: giornata ${round.number} del FantaValanga`
      : `Giornata ${round.number} del FantaValanga`;
  const lines = raceLines(races).map((l) => `• ${l}`).join('\n');
  const picks = d.picks.slice(0, 3).map((p) => `${p.name} (${percent(p.share)})`).join(', ');
  const bargains = d.bargains.slice(0, 3).map((b) => `${b.name} (${b.price} fiocchi)`).join(', ');
  const picksLine = picks ? `\nI più scelti finora: ${picks}.` : '';
  const bargainLine = bargains ? `\nGli affari del listino: ${bargains}.` : '';

  const instagram = [
    `${headline} ⛷️ ${range}`,
    '',
    lines,
    '',
    `Formazione entro ${lock}.${picksLine}${bargainLine}`,
    '',
    `Squadra gratis in 3 minuti, sfida gli amici nella tua lega: link in bio (${SITE}).`,
    '',
    hashtags(races, special(races)),
  ].join('\n');

  const facebook = [
    `${headline}, ${range}.`,
    '',
    lines,
    '',
    `La formazione si chiude ${lock}. Si sceglie una squadra di 6 atleti (3 uomini e 3 donne) con 100 fiocchi e un capitano che vale doppio.${picksLine}`,
    '',
    `È gratis e non è tardi per entrare: ${PLAY_URL}`,
  ].join('\n');

  const whatsapp = [
    `⛷️ *${headline}* (${range})`,
    lines,
    `⏰ Formazione entro *${lock}*`,
    `Fai la squadra o entra nella mia lega: ${PLAY_URL}`,
  ].join('\n');

  const alt = `Anteprima della giornata ${round.number} del FantaValanga, ${range}: ${raceLines(races).join('; ')}. Formazione entro ${lock}.`;
  const when = `Il giorno prima della chiusura, la sera (19–21); storia di promemoria la mattina della chiusura, 2–3 ore prima (${lock}).`;
  return { title: `Anteprima giornata ${round.number}`, instagram, facebook, whatsapp, alt, when };
}

function podiumLine(s: RaceSummary): string {
  return s.podium.map((a, i) => `${i + 1}. ${a.name} (${a.nation})`).join('  ');
}

export function resultsTexts(d: ResultsData): KitTexts {
  const day = longDay(d.date);
  const raceRaces = d.races.map((s) => s.race);
  const blocks = d.races.map((s) => {
    const top = s.topScorers[0];
    const share = s.winnerShare === null ? '' : ` ${winnerShareText(s.winnerShare)}.`;
    const topLine = top ? `\nMiglior punteggio FantaValanga: ${top.name}, ${top.points} punti.` : '';
    return `${raceName(s.race)} a ${s.race.location}\n${podiumLine(s)}${topLine}${share}`;
  });
  const stats = d.roundStats && d.roundStats.teams > 0
    ? `\n\nGiornata ${d.round.number} chiusa: ${d.roundStats.teams} squadre in gara, record di giornata ${d.roundStats.best} punti, media ${d.roundStats.average}.`
    : '';
  const next = '\n\nNon hai ancora la squadra? Entri dalla prossima gara, gratis.';

  const instagram = [
    `Risultati di ${day} 🏁`,
    '',
    blocks.join('\n\n') + stats,
    next.trim(),
    `Link in bio (${SITE}).`,
    '',
    hashtags(raceRaces, special(raceRaces)),
  ].join('\n');
  const facebook = [`Com'è andata ${day} al FantaValanga:`, '', blocks.join('\n\n') + stats, next.trim() + ` ${PLAY_URL}`].join('\n');
  const whatsapp = [
    `🏁 *Risultati di ${day}*`,
    ...d.races.map((s) => `*${raceName(s.race)}*: ${s.podium[0] ? `vince ${s.podium[0].name}` : 'nessun risultato'}${s.topScorers[0] ? `, top fanta ${s.topScorers[0].name} (${s.topScorers[0].points})` : ''}`),
    `Guarda i tuoi punti: ${PLAY_URL}`,
  ].join('\n');
  const alt = `Risultati di ${day} al FantaValanga: ${d.races.map((s) => `${raceName(s.race)} a ${s.race.location}, vince ${s.podium[0]?.name ?? 'nessuno'}`).join('; ')}.`;
  const when = 'Subito dopo l\'ultima gara del giorno (entro un\'ora dall\'arrivo); in storia anche il podio di ogni gara appena finisce.';
  return { title: `Risultati ${shortDay(d.date)}`, instagram, facebook, whatsapp, alt, when };
}
