Ciao. Devi aiutarmi a preparare la mia app FantaValanga per iPhone, dal mio browser (sono già entrato su Apple Developer, App Store Connect e GitHub). Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere chiavi, password o il contenuto di file nella chat. ID chiave, ID emittente, Team ID e ID Apple invece non sono segreti: puoi scriverli.
- Quando servono la mia password, l'autenticazione a due fattori, un pagamento o il download di un file, fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Non modificare file su GitHub e non cancellare niente.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

Dati dell'app: nome FantaValanga · ID pacchetto (Bundle ID) com.fantavalanga.app · lingua Italiano · gratuita · repository GitHub https://github.com/LucaGhirardello/fantavalanga

PASSO 1 – Account sviluppatore
Apri https://developer.apple.com/account. Dimmi se l'iscrizione all'Apple Developer Program è attiva, in attesa o non iniziata. Se non è attiva, fermati qui: la faccio io dall'app Apple Developer sull'iPhone. Se è attiva, apri «Membership details» e dimmi il Team ID (10 caratteri).

PASSO 2 – Identificativo dell'app
Apri https://developer.apple.com/account/resources/identifiers/list. Se non esiste già com.fantavalanga.app: premi + → App IDs → App → Continue. Description: FantaValanga. Bundle ID: Explicit, com.fantavalanga.app. Tra le Capabilities spunta: Associated Domains, Push Notifications, Sign In with Apple. Continue → Register.

PASSO 3 – L'app in App Store Connect
Apri https://appstoreconnect.apple.com/apps. Se non esiste già FantaValanga: + → Nuova app. Piattaforma iOS · Nome FantaValanga · Lingua principale Italiano · ID pacchetto com.fantavalanga.app · SKU fantavalanga · Accesso completo → Crea. Poi in «Informazioni sull'app» dimmi l'ID Apple (un numero di circa 10 cifre).

PASSO 4 – Chiave per le build automatiche
Apri https://appstoreconnect.apple.com/access/integrations/api. Se serve, «Richiedi accesso». Nella scheda «Chiavi del team» premi + → nome EAS → accesso Admin → Genera. Dimmi l'ID chiave e l'ID emittente (in alto nella pagina). Poi fermati: il file della chiave (AuthKey_….p8) lo scarico io, si può scaricare una volta sola.

PASSO 5 – Secret su GitHub
Apri https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions e aggiungi con «New repository secret» (se uno esiste già, dimmelo e non toccarlo):
- APPLE_TEAM_ID = il Team ID del passo 1
- ASC_KEY_ID = l'ID chiave del passo 4
- ASC_ISSUER_ID = l'ID emittente del passo 4
Il quarto, ASC_API_KEY_P8, lo creo io: fermati e dimmi quando sei arrivato lì (dovrò aprire il file .p8 con il Blocco note e incollarne tutto il contenuto, righe BEGIN ed END comprese).

Alla fine riassumimi: Team ID, ID Apple dell'app, ID chiave, ID emittente (nessun segreto), i secret creati e cosa resta da fare a me.
