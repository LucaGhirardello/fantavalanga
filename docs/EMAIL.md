# Email di accesso con Brevo (L2, lancio di dicembre)

Aggiornato il 01/12/2026. **Fatto:** Brevo collegato da Luca il 30/11, accesso via email riacceso il 01/12. Per ricontrollare che le email partano: GitHub → Actions → «Email check» → Run workflow (manda 3 email di prova all'indirizzo dell'account demo). Decisi con Luca: dominio **fantavalanga.com** (comprato su Cloudflare) e **Brevo gratuito**, che manda 300 email al giorno: va bene a Luca. Il mittente è `noreply@fantavalanga.com`.

Perché serve: il servizio email incluso in Supabase manda circa 2 email l'ora e non permette di cambiare il testo. Con Brevo arrivano le email in italiano con il **codice a 6 cifre**, che serve per entrare dall'app sul telefono.

Chi entra con Google o Apple non usa email: per questo nella pagina di accesso stanno in alto.

## Passi per Luca (dopo aver comprato fantavalanga.com)

### 1. Account Brevo e dominio
1. Crea l'account gratuito su https://www.brevo.com (piano Free).
2. In alto a destra apri il menu del tuo nome → **Senders, Domains & Dedicated IPs** → scheda **Domains** → **Add a domain** → `fantavalanga.com`.
3. Brevo propone di configurare il dominio **in automatico su Cloudflare**: accetta ed entra con il tuo account Cloudflare. Se non lo propone, Brevo mostra 3–4 record da copiare in Cloudflare (**dash.cloudflare.com → fantavalanga.com → DNS → Records → Add record**), di solito:
   - un record **TXT** `brevo-code:…` (verifica del dominio);
   - due record **CNAME** `brevo1._domainkey` e `brevo2._domainkey` (firma DKIM);
   - un record **TXT** `_dmarc` con `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com`;
   - se Brevo lo chiede, un record **TXT** SPF sulla radice (`@`) con `v=spf1 include:spf.brevo.com ~all`. Se esiste già un record SPF, Brevo va aggiunto dentro quello: due record SPF non funzionano.

   Copia i valori **esattamente** come li mostra Brevo. Per i CNAME, in Cloudflare lascia la **nuvoletta grigia** («DNS only»), non arancione.
4. Torna su Brevo e premi **Authenticate**: dopo qualche minuto il dominio diventa «Authenticated».
5. Scheda **Senders** → **Add a sender**: nome `FantaValanga`, email `noreply@fantavalanga.com`.

### 2. Chiave SMTP
Su Brevo: menu del tuo nome → **SMTP & API** → scheda **SMTP** → **Generate a new SMTP key** (nome «Supabase»). Copia la chiave e il **Login** mostrato nella stessa pagina (tipo `9xxxxx001@smtp-brevo.com`). Non mandarli in chat e non metterli su GitHub: vanno solo su Supabase.

### 3. Supabase (progetto vero)
1. **Authentication → Emails → SMTP Settings → Enable Custom SMTP**:
   - Sender email: `noreply@fantavalanga.com`; Sender name: `FantaValanga`;
   - Host: `smtp-relay.brevo.com`; Port: `587`;
   - Username: il Login di Brevo; Password: la chiave SMTP. Salva.
2. **Authentication → Rate Limits → «Rate limit for sending emails»**: metti **300** (l'ora). Il tetto vero sono le 300 email al giorno di Brevo.
3. **Authentication → Emails → Templates**:
   - **Magic Link**: oggetto `Il tuo codice per FantaValanga: {{ .Token }}`; nel riquadro del testo incolla tutto il file `supabase/templates/magic_link.html`;
   - **Confirm signup**: oggetto `Benvenuto su FantaValanga: il tuo codice è {{ .Token }}`; testo: tutto il file `supabase/templates/confirmation.html`.

   Salva ciascuno.
4. **Authentication → Sign In / Providers → Email**: controlla che «Email OTP Length» sia **6**.
5. **Authentication → URL Configuration**: Site URL `https://fantavalanga.com`. Nei Redirect URLs aggiungi `https://fantavalanga.com/**`, `https://www.fantavalanga.com/**` e `fantavalanga://**`, lasciando quelli che ci sono.

Durata dell'accesso: sul piano gratuito chi entra **resta collegato finché non esce**. Le sessioni non scadono da sole: non c'è niente da allungare e si mandano poche email.

### 4. Avvisa Claude
Claude attiva nell'app il campo per il codice a 6 cifre, che è già pronto. Poi si prova l'accesso con l'indirizzo di un amico, dal sito e dal telefono.

## Mail automatiche ai nuovi giocatori (27/12/2026)

Testi, privacy e invio approvati da Luca il 27/12. Partono 24 ore dopo l'iscrizione, tra le 9 e le 20, con la notifica a chi ha gli avvisi accesi:
- **«Il cancelletto ti aspetta»** a chi non ha una squadra, o l'ha lasciata senza atleti;
- **«Da solo in seggiovia?»** a chi ha la squadra ma nessuna lega (24 ore dopo la squadra, e mai nello stesso giorno dell'altra).

Ognuna una volta sola a testa, al massimo 100 al giorno (Brevo ne manda 300, codici di accesso compresi). In fondo c'è il link «Non voglio più ricevere queste mail» (pagina `/stop-mail`).

Le manda `scripts/player-mails.ts`, dopo ogni «FIS sync», con il segreto GitHub `BREVO_MAIL_KEY` (una chiave **API** di Brevo, diversa da quella SMTP di Supabase). Senza il segreto non parte niente. Prova: Actions → «Email check» → spunta «the two automatic emails», arrivano solo all'indirizzo dell'account demo. Testi in `strings.ts` (`playerMails`), immagini in `public/mail`.
