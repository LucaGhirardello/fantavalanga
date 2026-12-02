# Claude for Chrome: Google Search Console per fantavalanga.com

Testo da incollare in una conversazione nuova di Claude for Chrome (02/12/2026).
Prima entra tu su Google (l'account che vuoi come proprietario del sito in Search Console) e su Cloudflare.

Perché: dal 02/12 il sito ha una descrizione in italiano; Search Console serve a chiedere a Google di aggiornare subito il risultato (invece di aspettare giorni o settimane) e, più avanti, a vedere come viene trovato il sito.

---

Ciao. Devi aiutarmi a collegare il mio sito fantavalanga.com a Google Search Console e a chiedere a Google di aggiornarne il risultato, dal mio browser (sono già entrato su Google e su Cloudflare). Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere password o chiavi segrete nella chat. Il codice di verifica di Google (inizia con «google-site-verification=») NON è segreto: puoi scriverlo.
- Quando servono la mia password, l'autenticazione a due fattori, un pagamento o un'autorizzazione tra due servizi (per esempio «Consenti a Google di accedere a Cloudflare»), fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Su Cloudflare lavora solo nel dominio fantavalanga.com e non modificare né cancellare record DNS esistenti: puoi soltanto aggiungerne uno nuovo di tipo TXT.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

PASSO 1 – Controllo iniziale
Apri https://search.google.com/search-console. Dimmi con quale account Google sei entrato. Se nell'elenco delle proprietà (menu in alto a sinistra) c'è già «fantavalanga.com» (o «https://fantavalanga.com/»), dimmelo e salta al passo 4.

PASSO 2 – Aggiungere il sito
Menu delle proprietà → «Aggiungi proprietà». Scegli il riquadro a sinistra «Dominio», scrivi fantavalanga.com (senza https e senza www) → Continua.
Google mostra un record TXT da aggiungere al DNS (google-site-verification=…). Dimmi il valore.
Se Google propone di verificare in automatico con Cloudflare («Inizia verifica» / «Start verification» con il logo di Cloudflare), puoi usarlo: quando chiede di entrare su Cloudflare o di autorizzare, fermati e lascia fare a me; poi vai al passo 4. Altrimenti continua con il passo 3 e lascia aperta questa pagina.

PASSO 3 – Record TXT su Cloudflare
In un'altra scheda apri https://dash.cloudflare.com → dominio fantavalanga.com → DNS → Records → «Add record»:
- Type: TXT
- Name: @
- Content: il valore del passo 2 (tutto, compreso «google-site-verification=»)
- TTL: Auto
→ Save. Non toccare gli altri record.
Torna alla scheda di Search Console e premi «Verifica». Se dice che non trova ancora il record, aspetta 5 minuti e riprova (fino a 3 volte); se fallisce ancora, fermati e dimmi il messaggio.

PASSO 4 – Chiedere a Google di aggiornare il sito
In Search Console, con la proprietà fantavalanga.com scelta, scrivi nella barra in alto («Controlla qualsiasi URL in "fantavalanga.com"») https://fantavalanga.com/ e premi Invio. Aspetta il controllo, poi premi «Richiedi indicizzazione» e aspetta la conferma. Fai lo stesso per https://fantavalanga.com/privacy.
Se dice che hai superato il limite giornaliero, fermati e dimmelo.

Alla fine riassumimi: account proprietario, proprietà creata e verificata (e come), indicizzazione richiesta per quali indirizzi, cosa resta da fare a me.

---

Dopo:
- Google aggiorna il risultato di solito entro qualche giorno. Per controllare: cerca «fantavalanga» su Google.
- Il record TXT va lasciato su Cloudflare: se lo togli, Search Console perde la verifica.

## Seconda parte: la sitemap (02/12, fatta la prima parte)

Il sito ha `https://fantavalanga.com/sitemap.xml` (home, regolamento, privacy) e `robots.txt`, scritti a ogni pubblicazione da `scripts/web-routes.mjs`. Testo da incollare:

---

Ciao. Devi aiutarmi a inviare la sitemap del mio sito fantavalanga.com a Google Search Console, dal mio browser (sono già entrato su Google con l'account proprietario del sito). Dimmi in una riga cosa hai fatto a ogni passo. Non scrivere password; se servono password o autenticazione a due fattori fermati e lascia fare a me. Non cancellare niente. Se qualcosa non corrisponde, fermati e chiedimi.

PASSO 1 – Controllo della sitemap
Apri https://fantavalanga.com/sitemap.xml: deve mostrare un elenco con tre indirizzi (https://fantavalanga.com/, /rules e /privacy). Dimmi cosa vedi. Se invece si apre l'app o una pagina di errore, fermati e dimmelo.

PASSO 2 – Invio a Search Console
Apri https://search.google.com/search-console → proprietà «fantavalanga.com» → menu a sinistra «Sitemap». In «Aggiungi una nuova sitemap» scrivi https://fantavalanga.com/sitemap.xml → Invia. Dimmi lo stato che mostra (es. «Riuscita», «Impossibile recuperare»: se dice «In attesa» va bene, Google la legge entro qualche ora).

PASSO 3 – Il regolamento
Nella barra in alto («Controlla qualsiasi URL…») scrivi https://fantavalanga.com/rules → Invio → «Richiedi indicizzazione». Se dice che hai superato il limite giornaliero, fermati e dimmelo.

Alla fine riassumimi: cosa mostrava la sitemap, stato dell'invio, esito della richiesta per /rules.
