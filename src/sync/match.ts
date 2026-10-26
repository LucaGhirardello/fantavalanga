// Recognising FIS athletes among ours. FIS writes names without accents and with
// German-style transliteration ("OEHLUND Cornelia" for Cornelia Öhlund), and splits
// first and last names differently ("PINHEIRO BRAATHEN Lucas"), so we compare the
// set of words of the full name, plus the nation.

export interface KnownAthlete {
  id: number;
  first_name: string;
  last_name: string;
  nation: string;
  fis_code: string | null;
}

export interface FisName {
  fisCode: string;
  firstName: string;
  lastName: string;
  nation: string;
}

const TRANSLITERATION: Record<string, string> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  ß: 'ss',
  ø: 'oe',
  å: 'aa',
  æ: 'ae',
};

const stripAccents = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Order-independent key of the words of a name: "Lie McGrath Atle" → "atle lie mcgrath". */
function nameKey(text: string): string {
  return stripAccents(text.toLowerCase().replace(/['’]/g, ''))
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w !== '')
    .sort()
    .join(' ');
}

/** Both spellings FIS may use for one of our names: "Öhlund" → "ohlund" and "oehlund". */
export function nameKeys(firstName: string, lastName: string): string[] {
  const full = `${firstName} ${lastName}`.toLowerCase();
  const transliterated = full.replace(/[äöüßøåæ]/g, (c) => TRANSLITERATION[c]);
  return [...new Set([nameKey(full), nameKey(transliterated)])];
}

/** The athlete matching a FIS entry: by FIS code first, then by name and nation. */
export function matchAthlete<T extends KnownAthlete>(entry: FisName, athletes: T[]): T | null {
  const byCode = athletes.find((a) => a.fis_code !== null && a.fis_code === entry.fisCode);
  if (byCode) return byCode;
  const key = nameKey(`${entry.firstName} ${entry.lastName}`);
  // Also compare without spaces: FIS writes "HURT A J" for AJ Hurt.
  const compact = compactKey(entry.firstName, entry.lastName);
  return (
    athletes.find(
      (a) =>
        a.fis_code === null &&
        a.nation === entry.nation &&
        (nameKeys(a.first_name, a.last_name).includes(key) || compactKeys(a.first_name, a.last_name).includes(compact)),
    ) ?? null
  );
}

/** Letters only, first name then last name: "A J" + "HURT" → "ajhurt". */
function compactKey(firstName: string, lastName: string): string {
  return stripAccents(`${firstName}${lastName}`.toLowerCase()).replace(/[^a-z]/g, '');
}

/** Our name compacted in both orders, since FIS may put everything in the surname ("HURT A J"). */
function compactKeys(firstName: string, lastName: string): string[] {
  const transliterate = (t: string) => t.toLowerCase().replace(/[äöüßøåæ]/g, (c) => TRANSLITERATION[c]);
  const [f, l] = [transliterate(firstName), transliterate(lastName)];
  return [
    ...new Set([
      compactKey(firstName, lastName),
      compactKey(lastName, firstName),
      compactKey(f, l),
      compactKey(l, f),
    ]),
  ];
}

/** "MOLTZAN" → "Moltzan", "PINHEIRO BRAATHEN" → "Pinheiro Braathen" (for athletes we add). */
export function titleCase(text: string): string {
  return text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}
