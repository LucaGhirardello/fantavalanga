/**
 * All user-facing text lives here (Italian).
 * The commercial name appears only in APP_NAME, so it is easy to change.
 */

export const APP_NAME = 'FantaValanga';

export const strings = {
  appName: APP_NAME,
  tagline: 'Il fantasy game della Coppa del Mondo di sci alpino',
  tabs: {
    athletes: 'Listino',
    team: 'Squadra',
    account: 'Account',
  },
  athletes: {
    title: 'Listino atleti',
    searchPlaceholder: 'Cerca un atleta',
    all: 'Tutti',
    men: 'Uomini',
    women: 'Donne',
    allNations: 'Tutte le nazioni',
    credits: 'crediti',
    count: (n: number) => (n === 1 ? '1 atleta' : `${n} atleti`),
    empty: 'Nessun atleta con questi filtri.',
    loadError: 'Impossibile caricare il listino. Riprova più tardi.',
    retry: 'Riprova',
    priceRanges: {
      all: 'Ogni prezzo',
      low: 'Fino a 10',
      mid: '11–20',
      high: 'Oltre 20',
    },
  },
  disciplines: {
    DH: 'Discesa',
    SG: 'SuperG',
    GS: 'Gigante',
    SL: 'Slalom',
  },
  team: {
    title: 'La mia squadra',
    loginNeeded: 'Accedi per creare la tua squadra.',
    comingSoon: 'Presto potrai creare la tua squadra: 6 atleti, 3 uomini e 3 donne, 100 crediti.',
  },
  account: {
    title: 'Account',
    signedInAs: 'Hai effettuato l’accesso come',
    signOut: 'Esci',
    loginNeeded: 'Non hai ancora effettuato l’accesso.',
  },
  login: {
    title: 'Accedi',
    intro: 'Inserisci la tua email: ti mandiamo un link per entrare. Niente password.',
    emailLabel: 'Email',
    emailPlaceholder: 'nome@esempio.it',
    sendCode: 'Mandami il link',
    codeSent: (email: string) =>
      `Ti abbiamo scritto a ${email}. Apri l’email e tocca il link: l’app si aprirà già collegata al tuo account. Puoi chiudere questa pagina.`,
    codeLabel: 'Hai ricevuto un codice a 6 cifre? Inseriscilo qui',
    verify: 'Entra',
    changeEmail: 'Usa un’altra email',
    invalidEmail: 'Controlla l’indirizzo email.',
    invalidCode: 'Codice non valido o scaduto. Riprova.',
    sendError: 'Non siamo riusciti a mandare l’email. Riprova tra qualche minuto.',
    button: 'Accedi',
  },
} as const;
