// Adds to app.json what cannot be written there: the Firebase file of the Android app.
// Without it Android gives no push token and "Riattiva gli avvisi" fails (16/12).
// On EAS Build the file comes from the EAS file variable GOOGLE_SERVICES_JSON (copied
// from the GitHub secret of the same name by the "EAS build" workflow); locally, from
// ./google-services.json if present. It is never committed.
import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

const localFile = './google-services.json';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (existsSync(localFile) ? localFile : undefined);
  return {
    ...config,
    name: config.name ?? 'FantaValanga',
    slug: config.slug ?? 'skigame',
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  };
};
