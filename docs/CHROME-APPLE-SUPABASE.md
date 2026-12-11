Ciao. Devi aiutarmi ad accendere «Accedi con Apple» per la mia app FantaValanga, dal mio browser. Sono già entrato su Supabase e sul sito Apple Developer.

Regole:
- Non scrivere chiavi o password nella chat.
- Non cambiare niente oltre a quello descritto qui sotto. Non toccare gli altri provider: Google ed Email devono restare accesi come sono.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

COMPITO 1 – Controllare che l'app iPhone possa usare «Accedi con Apple» (solo controllo, niente modifiche)
1. Apri https://developer.apple.com/account/resources/identifiers/list
2. Apri l'identificatore con Bundle ID «com.fantavalanga.app».
3. Nell'elenco Capabilities controlla che «Sign In with Apple» sia spuntata.
   - Se è spuntata, passa al compito 2.
   - Se non è spuntata, fermati e dimmelo: non spuntarla tu.

COMPITO 2 – Accendere il provider Apple su Supabase
1. Apri https://supabase.com/dashboard/project/atsmmdgetfklmmivgndk/auth/providers
   Il progetto deve chiamarsi «fantavalanga». Se è un altro, per esempio «fantavalanga-carico», fermati.
2. Apri il provider «Apple» e accendi l'interruttore «Enable Sign in with Apple» (può chiamarsi anche «Enable Apple provider»).
3. Nel campo «Client IDs» scrivi esattamente: com.fantavalanga.app
4. Lascia vuoti «Secret Key (for OAuth)» e tutti gli altri campi. L'app usa l'accesso Apple «nativo» dell'iPhone, che non ha bisogno della chiave segreta.
   - Se Supabase non ti lascia salvare senza la chiave segreta, fermati e copiami il messaggio di errore.
5. Premi «Save».
6. Ricarica la pagina e controlla tre cose:
   - Apple risulta «Enabled»;
   - «Client IDs» contiene com.fantavalanga.app;
   - Google ed Email sono ancora accesi.

Alla fine riassumimi in una riga:
- esito del compito 1 (Sign In with Apple spuntata sì/no);
- esito del compito 2 (Apple acceso sì/no, Client IDs corretto sì/no, Google ed Email ancora accesi sì/no).
