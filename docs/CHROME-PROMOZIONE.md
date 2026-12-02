# Claude for Chrome: link TestFlight pubblico e statistiche del sito

Testo da incollare in una conversazione nuova di Claude for Chrome (02/12/2026).
Prima entra tu su GitHub e su Cloudflare.

Perché:
- **Link TestFlight pubblico:** chiunque abbia il link installa l'app iPhone (fino a 10.000 persone), senza aggiungerlo a mano come Chiara. Per la revisione beta Apple vuole un contatto (nome, telefono, email) che chiama solo se serve: lo salviamo come secret su GitHub, così non finisce nel codice né in chat. Poi Claude Code configura tutto e manda la build alla revisione beta (circa un giorno).
- **Statistiche del sito:** Cloudflare Web Analytics, gratis e senza cookie (niente banner): quante visite, da dove arrivano, quali pagine.

---

Ciao. Devi aiutarmi con due impostazioni della mia app FantaValanga, dal mio browser (sono già entrato su GitHub e Cloudflare). Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere password, chiavi o numeri di telefono nella chat.
- Quando servono la mia password, l'autenticazione a due fattori, un pagamento o un valore che devo scrivere io, fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Non cancellare niente (secret, progetti, impostazioni).
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

PASSO 1 – Il contatto per la revisione beta di Apple (4 secret su GitHub)
Apri https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions. Per ognuno di questi quattro nomi, se esiste già dimmelo e non toccarlo; altrimenti «New repository secret», scrivi il nome e poi FERMATI: il valore lo scrivo io nel campo «Secret», poi premo io «Add secret».
- BETA_CONTACT_FIRST (il mio nome)
- BETA_CONTACT_LAST (il mio cognome)
- BETA_CONTACT_PHONE (il mio cellulare con il prefisso, es. +39 333 1234567)
- BETA_CONTACT_EMAIL (la mia email)
Alla fine dimmi quali dei quattro risultano nell'elenco (solo i nomi).

PASSO 2 – Statistiche del sito su Cloudflare
Apri https://dash.cloudflare.com → «Workers e Pages» (Workers & Pages) → il progetto Pages «fantavalanga» → scheda «Metriche» (Metrics). Nella sezione «Web Analytics», se è già attivo dimmelo; altrimenti premi «Abilita» (Enable) e conferma. Non cambiare altre impostazioni. Se Cloudflare propone di aggiungere un codice al sito a mano invece dell'attivazione automatica, fermati e dimmi cosa mostra.

Alla fine riassumimi: secret presenti, stato di Web Analytics.

---

Dopo:
- **Dillo a Claude Code**, che lancia la configurazione del link pubblico (Actions → «iOS upload» → `beta-setup`) e ti manda il link appena Apple approva.
- Con le statistiche attive, Claude Code aggiunge una riga all'informativa privacy (statistiche anonime del sito con Cloudflare, senza cookie).
