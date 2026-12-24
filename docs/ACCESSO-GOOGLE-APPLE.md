# Accesso con Google, Facebook e Apple

Preparato il 06/11/2026. Nell'app i pulsanti "Continua con Google", "Continua con Facebook" e "Continua con Apple" compaiono **da soli** appena il servizio è attivato su Supabase: finché non lo è, non si vedono (nessun pulsante che non funziona). Per ora funzionano nel browser (sito e telefono); nell'app degli store servirà un passaggio in più.

## Google (gratis, circa 15 minuti)

1. Vai su https://console.cloud.google.com e crea un progetto, per esempio "FantaValanga".
2. Menu → **Google Auth Platform** (o "API e servizi → Schermata consenso OAuth"):
   - nome app: `FantaValanga`, email di assistenza: la tua;
   - pubblico: **Esterno**;
   - email di contatto: la tua; salva.
   - Poi, in "Pubblico", premi **Pubblica app** (stato "In produzione"): così può entrare chiunque, non solo gli indirizzi di prova. Con i soli dati di base (email e nome) Google non chiede verifiche.
3. **Client → Crea client**:
   - tipo: **Applicazione web**, nome `FantaValanga web`;
   - Origini JavaScript autorizzate: `https://fantavalanga.expo.app`
   - URI di reindirizzamento autorizzati: `https://atsmmdgetfklmmivgndk.supabase.co/auth/v1/callback`
     (è il "Callback URL" che Supabase mostra nella pagina del provider Google: se è diverso, usa quello);
   - **Crea**, poi copia **ID client** e **Client secret** (il secret non va scritto in chat né nel codice).
4. Supabase → **Authentication → Sign In / Providers → Google**: attiva, incolla ID client e Client secret, salva.
5. Apri l'app senza accesso: compare "Continua con Google". Prova a entrare.

## Facebook (gratis, circa 20 minuti)

Prima: completare titolare ed email di contatto nell'informativa privacy (Claude li inserisce in `LEGAL`, `src/constants/strings.ts`): Meta vuole le due pagine pubbliche
- Informativa privacy: `https://fantavalanga.expo.app/privacy`
- Cancellazione dei dati: `https://fantavalanga.expo.app/eliminazione-dati`

1. Vai su https://developers.facebook.com → **Le mie app → Crea app**. Caso d'uso: **"Autentica e richiedi dati agli utenti con Facebook Login"**. Nome: `FantaValanga`.
2. Nel caso d'uso Facebook Login → **Personalizza → Autorizzazioni**: aggiungi `email` (oltre a `public_profile`).
3. **Facebook Login → Impostazioni**: in "URI di reindirizzamento OAuth validi" inserisci `https://atsmmdgetfklmmivgndk.supabase.co/auth/v1/callback` (il "Callback URL" che mostra Supabase nella pagina del provider Facebook; deve essere identico, senza barra finale). Salva.
4. **Impostazioni app → Di base**: copia **ID app** e **Chiave segreta** (non in chat). Compila: URL dell'informativa privacy, URL delle istruzioni per la cancellazione dei dati (vedi sopra), categoria (Giochi o Intrattenimento), icona.
5. Pubblica l'app (modalità **Live / Pubblicata**): finché è "in sviluppo" possono entrare solo gli account aggiunti come tester. Con i soli `public_profile` ed `email`, di solito Meta non chiede una revisione approfondita (da verificare al momento).
6. Supabase → **Authentication → Sign In / Providers → Facebook**: attiva, incolla ID app e chiave segreta, salva.
7. Apri l'app senza accesso: compare "Continua con Facebook".

## Apple (serve l'Apple Developer Program, 99 US$ l'anno) — in stand by fino all'App Store

È lo **stesso abbonamento** che serve per pubblicare l'app su App Store (iPhone): non è una spesa in più se l'app andrà sull'App Store. Il Play Store (Android) invece ha una quota separata, una tantum (indicativamente 25 US$), che non c'entra con Apple.

Nota: se un'app per iPhone offre l'accesso con Google, Apple in genere chiede di offrire anche "Accedi con Apple". Quindi conviene attivarlo quando si pubblica su App Store.

Passi, quando si decide (Claude guida passo passo): su developer.apple.com si creano un "Services ID" e una chiave "Sign in with Apple"; poi in Supabase → Authentication → Providers → Apple si inseriscono identificativi e chiave.

Prezzi e condizioni da ricontrollare sui siti ufficiali al momento dell'iscrizione.

## Apple: scollegare l'app quando qualcuno elimina l'account (24/12/2026)

Apple consiglia che, quando una persona entrata con Apple elimina l'account, l'app scolleghi FantaValanga dal suo ID Apple ([TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple), [Offering account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app)). Il codice è pronto (`supabase/functions/apple-revoke`, `src/features/account/apple-disconnect.ts`): sull'iPhone l'app chiede una conferma con Apple e il server scollega l'app. Finché la chiave non c'è, l'account si elimina lo stesso e l'ultima schermata spiega come togliere l'app dalle impostazioni dell'ID Apple (la via manuale che Apple descrive).

Per attivarlo serve una chiave «Sign in with Apple» (diversa dalla chiave di App Store Connect già in uso):
1. developer.apple.com → Account → «Certificates, Identifiers & Profiles» → «Keys» → «+».
2. Nome «FantaValanga Sign in with Apple», spunta «Sign in with Apple» → «Configure» → Primary App ID: `com.fantavalanga.app` → «Save» → «Continue» → «Register».
3. «Download»: il file `.p8` si scarica una sola volta. Tienilo al sicuro e non mandarlo a nessuno (né in chat né per email). Annota il «Key ID» (10 caratteri).
4. Il «Team ID» (10 caratteri) è in Account → «Membership details».
5. Supabase → progetto → «Edge Functions» → «Secrets»: aggiungi `APPLE_TEAM_ID`, `APPLE_KEY_ID` e `APPLE_PRIVATE_KEY` (tutto il testo del file `.p8`, aperto con Blocco note, comprese le righe BEGIN ed END).
6. Poi si pubblica la funzione `apple-revoke` e la si prova con un account Apple di prova. L'app non va ricompilata: la funzione si accende appena c'è la chiave.

## Email

L'accesso con l'email (qualsiasi indirizzo, non solo Gmail) resta sempre disponibile, sotto i pulsanti.

Fonti: [Supabase – Login with Facebook](https://supabase.com/docs/guides/auth/social-login/auth-facebook), [requisiti Live mode (forum)](https://remarpro.com/support/topic/facebook-data-deletion-request-callback-url), [Meta Platform Policy (discussione)](https://meta.discourse.org/t/facebook-login-policy/223106).
