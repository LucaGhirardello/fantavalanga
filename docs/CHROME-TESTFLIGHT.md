# Claude for Chrome: TestFlight e notifiche iPhone

Testo da incollare in una conversazione nuova di Claude for Chrome (01/12/2026).
Prima entra tu su App Store Connect, Apple Developer ed expo.dev.

---

Ciao. Devi aiutarmi a provare la mia app FantaValanga sull'iPhone con TestFlight e a preparare le notifiche, dal mio browser (sono già entrato su App Store Connect, Apple Developer ed expo.dev). Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere chiavi, password o il contenuto di file nella chat. ID chiave, Team ID e ID Apple invece non sono segreti: puoi scriverli.
- Quando servono la mia password, l'autenticazione a due fattori, un pagamento, il download o il caricamento di un file, fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Non cancellare e non revocare niente (chiavi, certificati, profili, build, gruppi, tester).
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

Dati: app FantaValanga · ID pacchetto com.fantavalanga.app · ID Apple dell'app 6840581669 · progetto Expo «skigame» (account luca1909).

PASSO 1 – Chiara come utente del team (per provare l'app sul suo iPhone)
Io non ho un iPhone: la tester è Chiara. Chiedimi la sua email (quella del suo Apple ID) e non scriverla da nessun'altra parte.
Apri https://appstoreconnect.apple.com/access/users. Se Chiara c'è già, dimmi il suo ruolo e vai al passo 2.
Altrimenti premi + (Aggiungi utente): nome e cognome che ti dico io, la sua email, ruolo **Marketing** (solo questo), accesso alle app: solo «FantaValanga» (non «Tutte le app») → Invita.
Chiara riceve un'email da Apple e deve accettare l'invito: dimmi quando sei arrivato qui e aspetta che io ti confermi che ha accettato.

PASSO 2 – Chiara come tester su TestFlight
Apri https://appstoreconnect.apple.com/apps/6840581669/testflight/ios. Dimmi se la build 1.0.0 (3) c'è e che stato mostra.
- Se accanto alla build compare «Manca conformità» / «Missing Compliance» o un pulsante «Gestisci»: rispondi che l'app NON usa crittografia diversa da quella standard del sistema (HTTPS), cioè la risposta «Nessuno degli algoritmi menzionati sopra» / «None of the algorithms mentioned above», e salva.
- A sinistra, sotto «Test interno» / «Internal Testing», apri il gruppo «Team (Expo)». Nella sezione «Tester» premi + e aggiungi Chiara. Salva.
- Se Chiara non compare tra quelli da scegliere (succede finché non ha accettato l'invito del passo 1), fermati e dimmelo.
- Se App Store Connect chiede le «Informazioni sul test» / «Test Information» prima di procedere: email per il feedback info@fantavalanga.com, descrizione «Fantasy game gratuito sulla Coppa del Mondo di sci alpino.» Salva.
Dimmi alla fine quanti tester ha il gruppo e se la build 1.0.0 (3) è disponibile per il gruppo.

PASSO 3 – Chiave per le notifiche (APNs)
Apri https://developer.apple.com/account/resources/authkeys/list. Se esiste già una chiave con «Apple Push Notifications service (APNs)» abilitato, dimmi il suo nome e Key ID e salta alla fine del passo (non crearne un'altra).
Altrimenti: premi + → Key Name «Push FantaValanga» → spunta «Apple Push Notifications service (APNs)» → se chiede di configurarla scegli l'ambiente «Sandbox & Production» → Continue → Register. Dimmi il Key ID (10 caratteri). Poi fermati: il file AuthKey_….p8 lo scarico io (si può scaricare una volta sola).

PASSO 4 – La chiave delle notifiche su Expo
Apri https://expo.dev/accounts/luca1909/projects/skigame/credentials → iOS → com.fantavalanga.app. Se c'è già una «Push Key» / «Push Notifications Key», dimmelo e non toccarla.
Altrimenti scegli di aggiungere una Push Key («Add a Push Key» / «Upload»): compila Key ID (quello del passo 3) e Team ID (lo trovi in https://developer.apple.com/account → Membership details). Quando chiede il file .p8, fermati: lo seleziono io. Dopo che l'ho caricato, salva e dimmi cosa mostra la pagina.

Alla fine riassumimi: Chiara invitata/accettata e con che ruolo, stato della build 1.0.0 (3), tester nel gruppo «Team (Expo)», Key ID della chiave APNs, se la Push Key è su Expo, cosa resta da fare a me.

---

Dopo:
- **Sull'iPhone di Chiara:** lei apre l'email di invito di TestFlight, installa l'app **TestFlight** dall'App Store e da lì FantaValanga (serve iOS 16.4 o successivo).
- **Altri amici della lega pilota:** come tester esterni (basta l'Apple ID, ma la prima build passa la revisione beta di Apple, circa un giorno). Da preparare quando servono.
- **Notifiche:** valgono per le build iPhone fatte dopo il caricamento della Push Key. Dillo a Claude Code, che prepara una nuova build e la manda a TestFlight.
- **Il file .p8 delle notifiche:** come quello della chiave EAS, tienilo solo in un posto non condiviso.
