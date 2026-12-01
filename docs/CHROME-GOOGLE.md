# Claude for Chrome: accesso con Google senza «supabase.co» e scheda squadra

Testo da incollare in una conversazione nuova di Claude for Chrome (01/12/2026).
Prima entra tu su GitHub, Supabase e Google Cloud (lo stesso account Google con cui hai configurato l'accesso con Google).

Perché: su GitHub manca il codice pubblico del client Google del sito (`GOOGLE_WEB_CLIENT_ID`). Senza, sito e app usano la pagina di Google di Supabase, che mostra «…supabase.co». Il codice dell'app è già pronto: servono solo queste impostazioni.

---

Ciao. Devi aiutarmi a sistemare l'accesso con Google della mia app FantaValanga e ad aggiornare il database, dal mio browser (sono già entrato su GitHub, Supabase e Google Cloud). Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere password o chiavi segrete nella chat. Il «Client ID» di Google (finisce con .apps.googleusercontent.com) NON è segreto: puoi scriverlo. Il «Client secret» invece sì: non copiarlo e non scriverlo mai.
- Quando servono la mia password, l'autenticazione a due fattori o un pagamento, fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Su Supabase lavora solo nel progetto «fantavalanga» (NON «fantavalanga-carico») e non cambiare niente: lì devi solo leggere.
- Non cancellare niente (secret, client, URI, record). Aggiungi soltanto.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

PASSO 1 – Aggiornare il database (scheda squadra)
Apri https://github.com/LucaGhirardello/fantavalanga/actions/workflows/db-migrate.yml → «Run workflow» → ramo main → spunta «Apply the migrations» → Run workflow. Aspetta che finisca (qualche minuto) e dimmi se è verde. Se è rosso, aprilo e dimmi il messaggio di errore del passo che ha fallito.

PASSO 2 – Il Client ID di Google
Apri https://supabase.com/dashboard → progetto fantavalanga → Authentication → Sign In / Providers → Google. Dimmi il «Client ID» (o il primo dei «Client IDs»). Non toccare nient'altro e non copiare il Client secret.

PASSO 3 – Indirizzi autorizzati su Google Cloud
Apri https://console.cloud.google.com/apis/credentials (scegli il progetto che contiene quel Client ID). Nella sezione «ID client OAuth 2.0» apri il client il cui ID è quello del passo 2 (tipo «Applicazione web»).
- In «Origini JavaScript autorizzate» deve esserci https://fantavalanga.com: se manca, aggiungilo.
- In «URI di reindirizzamento autorizzati» lascia tutti quelli che ci sono (in particolare quello che finisce con supabase.co/auth/v1/callback) e aggiungi https://fantavalanga.com/accedi-app (esattamente così, senza barra finale).
- Salva. Dimmi l'elenco delle origini e degli URI dopo il salvataggio.

PASSO 4 – Secret su GitHub
Apri https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions. Se esiste già GOOGLE_WEB_CLIENT_ID, dimmelo e non toccarlo. Altrimenti «New repository secret»: nome GOOGLE_WEB_CLIENT_ID, valore il Client ID del passo 2 → Add secret.

PASSO 5 – Ripubblicare il sito
Apri https://github.com/LucaGhirardello/fantavalanga/actions/workflows/deploy-web.yml → «Run workflow» → main → Run workflow. Aspetta che finisca e dimmi se è verde.

Alla fine riassumimi: esito del passo 1, Client ID, origini e URI salvati su Google, secret creato, esito della pubblicazione, cosa resta da fare a me.

---

Dopo:
- **Prova (tu):** sul telefono Android apri l'app → «Continua con Google»: deve aprirsi subito la scelta dell'account Google, senza la pagina intermedia, e senza «supabase.co». Lo stesso dal sito fantavalanga.com.
- **«FantaValanga» al posto di «fantavalanga.com»:** Google scrive il nome dell'app solo dopo la verifica del marchio (gratuita, pochi giorni): Google Cloud → Google Auth Platform → Branding → nome «FantaValanga», logo, home page https://fantavalanga.com, privacy https://fantavalanga.com/privacy → Salva → «Verifica il branding». I passaggi sono anche in `docs/STATO.md`.
