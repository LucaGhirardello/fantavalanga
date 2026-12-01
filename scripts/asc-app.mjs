// Looks up the app on App Store Connect with the API key (used by the "EAS build"
// workflow, action ios-setup) and prints its Apple ID (the number eas.json needs as
// submit.production.ios.ascAppId; not a secret). Reads nothing else, changes nothing.
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { BUNDLE_ID, findApp } from './asc-api.mjs';

const app = await findApp();
if (app) console.log(`App Store Connect: app "${app.attributes.name}" (${BUNDLE_ID}, SKU ${app.attributes.sku}), Apple ID ${app.id}`);
else console.log(`App Store Connect: no app with ${BUNDLE_ID} yet (App → + → Nuova app).`);
