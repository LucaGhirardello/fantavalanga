/**
 * All user-facing text lives here (Italian).
 * The commercial name appears only in APP_NAME, so it is easy to change.
 */

export const APP_NAME = 'FantaValanga';

export const strings = {
  appName: APP_NAME,
  tagline: 'Il fantasy game della Coppa del Mondo di sci alpino',
  home: {
    comingSoon: 'Lavori in corso: presto potrai creare la tua squadra.',
  },
  backend: {
    checking: 'Verifica collegamento al server…',
    connected: 'Collegato al server',
    notConfigured: 'Server non configurato (manca il file .env)',
    error: 'Server non raggiungibile',
  },
} as const;
