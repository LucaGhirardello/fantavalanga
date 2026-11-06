# Accesso con Google e con Apple

Preparato il 06/11/2026. Nell'app i pulsanti "Continua con Google" e "Continua con Apple" compaiono **da soli** appena il servizio è attivato su Supabase: finché non lo è, non si vedono (nessun pulsante che non funziona). Per ora funzionano nel browser (sito e telefono); nell'app degli store servirà un passaggio in più.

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

## Apple (serve l'Apple Developer Program, 99 US$ l'anno)

È lo **stesso abbonamento** che serve per pubblicare l'app su App Store (iPhone): non è una spesa in più se l'app andrà sull'App Store. Il Play Store (Android) invece ha una quota separata, una tantum (indicativamente 25 US$), che non c'entra con Apple.

Nota: se un'app per iPhone offre l'accesso con Google, Apple in genere chiede di offrire anche "Accedi con Apple". Quindi conviene attivarlo quando si pubblica su App Store.

Passi, quando si decide (Claude guida passo passo): su developer.apple.com si creano un "Services ID" e una chiave "Sign in with Apple"; poi in Supabase → Authentication → Providers → Apple si inseriscono identificativi e chiave.

Prezzi e condizioni da ricontrollare sui siti ufficiali al momento dell'iscrizione.
