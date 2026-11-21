# App per iPhone e Android: account, build e store

Guida per Luca. Le build le fa **EAS Build** (Expo, piano gratuito: 15 build iPhone e 15 Android al mese, in coda a bassa priorità: può volerci anche un'ora). Si avviano da GitHub: **Actions → «EAS build» → Run workflow**.

Identificativo dell'app (proposto da Claude, da confermare): **`it.fantavalanga.app`**, uguale per iPhone e Android. Dopo il primo caricamento su Play Console non si può più cambiare.

---

## 1. Google Play (Android)

Perché è urgente: per gli account personali nuovi Google chiede **12 tester iscritti a un test chiuso per 14 giorni di fila** prima di poter pubblicare. Il conteggio parte quando c'è una build nel test chiuso.

### 1.1 Account (una volta)
1. Vai su https://play.google.com/console/signup, scegli **Account personale**, paga i 25 $.
2. Completa la **verifica dell'identità** (documento) e la verifica del telefono. Può richiedere qualche giorno: fallo subito.

### 1.2 Creare l'app
1. Play Console → **Crea app**.
2. Nome: **FantaValanga** · Lingua predefinita: **Italiano** · **App** · **Gratuita**.
3. Spunta le dichiarazioni (norme del programma, leggi sull'esportazione) → **Crea app**.

### 1.3 Test chiuso con i 12 tester
1. Menu a sinistra → **Test → Test chiuso** → **Crea traccia** (oppure usa la traccia «Alpha» già pronta).
2. Scheda **Tester** → **Crea elenco email** → nome «Tester FantaValanga» → incolla i **12 indirizzi Gmail** (uno per riga) → Salva. Spunta l'elenco.
3. Copia il **link per partecipare** (in fondo alla scheda Tester): va mandato ai 12 tester. Ognuno deve aprirlo, toccare **Diventa un tester** e poi installare l'app da Play Store. **Devono restare iscritti per 14 giorni.**
4. Scheda **Paesi/regioni** → aggiungi **Italia** (e altri se vuoi).

### 1.4 Caricare la prima build (a mano, solo la prima volta)
1. GitHub → Actions → **EAS build** → Run workflow → action **status**: in fondo al log c'è l'ultima build Android con il link al file **.aab** (o aprila su expo.dev → progetto skigame → Builds → Download).
2. Play Console → Test chiuso → **Crea nuova release** → **Carica** il file `.aab`.
   - Se chiede la **firma dell'app di Play**: accetta «Firma dell'app di Google Play» (consigliato).
3. Nome della release: lascia quello proposto. Note: «Prima versione di prova».
4. **Avanti → Salva → Invia per la revisione** (la prima revisione del test chiuso può richiedere qualche giorno).

Prima dell'invio Play Console chiede di completare alcune schede in **Contenuti dell'app** (si possono compilare dopo per le versioni successive, ma per il test chiuso servono quasi tutte):
- **Norme sulla privacy:** per ora https://fantavalanga.expo.app/privacy (poi fantavalanga.com/privacy).
- **Accesso alle app:** «Tutte le funzionalità sono disponibili senza limitazioni»? No: serve l'accesso. Scegli «Alcune funzionalità sono limitate» e aggiungi l'account demo (L3, te lo preparo io).
- **Annunci:** No. **Classificazione dei contenuti:** questionario (nessuna violenza, nessun gioco con soldi veri). **Pubblico di destinazione:** 18+. **Sicurezza dei dati:** ti preparo il riepilogo io (L6). **App governative / finanziarie / salute:** No.

Le build successive arrivano ai tester come **aggiornamenti**: le carichi nella stessa traccia con «Crea nuova release».

---

## 2. Apple (iPhone)

### 2.1 Account (una volta)
1. https://developer.apple.com/programs/enroll/ → iscriviti come **persona fisica** (Individual) con il tuo Apple ID (serve l'autenticazione a due fattori). 99 € l'anno. L'approvazione richiede di solito 24–48 ore.

### 2.2 Chiave per EAS (così le build partono da GitHub senza password)
1. https://appstoreconnect.apple.com → **Utenti e accesso** → scheda **Integrazioni** → **App Store Connect API** → (la prima volta) «Richiedi accesso».
2. **Chiavi del team** → **+** → Nome «EAS» → Accesso **Admin** → Genera.
3. **Scarica la chiave** (file `AuthKey_XXXX.p8`, si scarica una volta sola) e annota **ID chiave** e **ID emittente** (in alto nella pagina).
4. Il tuo **Team ID**: https://developer.apple.com/account → Membership details → Team ID (10 caratteri).
5. Su GitHub → Settings → Secrets and variables → Actions → New repository secret, aggiungi:
   - `ASC_API_KEY_P8` = tutto il contenuto del file `.p8` (aprilo con il Blocco note, copia tutto, comprese le righe BEGIN/END);
   - `ASC_KEY_ID` = ID chiave;
   - `ASC_ISSUER_ID` = ID emittente;
   - `APPLE_TEAM_ID` = Team ID.

### 2.3 Creare l'app in App Store Connect
1. App Store Connect → **App** → **+** → **Nuova app**.
2. Piattaforma **iOS** · Nome **FantaValanga** · Lingua principale **Italiano** · ID pacchetto: **it.fantavalanga.app** (se non compare nell'elenco, lo crea la prima build: riprova dopo) · SKU: `fantavalanga` · Accesso completo.
3. Dopo la creazione, in **Informazioni sull'app** copia l'**ID Apple** (un numero, es. 6741234567) e mandalo a Claude: va in `eas.json` per l'invio a TestFlight.

### 2.4 Build e TestFlight
1. Actions → **EAS build** → action **build**, platform **ios**, profile **production**.
2. Quando la build è finita (action **status**: stato FINISHED): action **submit-ios** → la manda a TestFlight.
3. App Store Connect → TestFlight: aggiungi te stesso come **tester interno** e installa l'app con l'app TestFlight sull'iPhone.

---

## 3. Cosa fa il workflow «EAS build»
- **build**: lancia i test, copia indirizzo e chiave pubblica di Supabase nelle impostazioni della build, avvia la build su Expo e termina subito (la build continua su expo.dev).
- **status**: elenca le ultime build con stato e link per scaricare il file.
- **submit-ios**: manda l'ultima build iPhone a TestFlight.
- Profilo **preview** (solo Android): un file `.apk` da installare a mano su un telefono Android, utile per una prova veloce senza store.
