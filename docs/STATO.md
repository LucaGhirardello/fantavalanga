# Stato del progetto

Aggiornato: 04/11/2026, Fase 6 in corso (versione web online in preparazione).

## Fatto
- **Fase 1 (setup):** app Expo (TypeScript, Expo Router) che si apre nel browser, collegata a Supabase tramite `.env`, codice su GitHub (repository privato).
- **Fase 2 (punteggi):** modulo `src/scoring/` con calcolo per gara, settimana, capitano/vice, penalità cambi, formula prezzi. 32 test, incluso il caso SPEC da 598 punti (`npm test`).
- **Fase 3 (database):** 15 tabelle su Supabase con GRANT e policy RLS esplicite. Caricati 301 atleti (con prezzo e popolarità), 19 giornate, 83 gare (8 dei Mondiali di Crans-Montana con orari) e il catalogo dei 9 bonus giuria. I dati si rigenerano dai CSV in `supabase/seed-data` (`npm run seed:build`) e si ricaricano senza doppioni.
- **Fase 4 (accesso e listino):** app con due schede, Squadra (prima schermata) e Account (25/10 Luca ha tolto la scheda Listino: il listino si apre dalla squadra con "Aggiungi"). Listino ordinato per popolarità, con ricerca e filtri (uomini/donne, disciplina, fascia di prezzo, nazione); provato nel browser, anche a larghezza telefono. Accesso senza password con il link nell'email (il campo per il codice a 6 cifre è già pronto, ma si attiva solo con un servizio email esterno). 38 test.
- **Accesso provato da Luca** con il link (24/10 alle 20:28): funziona; il link apre l'app nel browser dove si legge l'email (Chrome). Campo del codice nascosto finché non c'è il servizio email esterno.
- **Luca è admin** (ruolo assegnato il 24/10 con il suo via libera).
- **Fase 5 (squadra):** creazione squadra (nome), formazione da 6 atleti con budget 100 e 3+3, capitano/vice, cambi gratuiti (1 a settimana, fino a 2; oltre non si può, se non con il jolly), jolly (1 a stagione, azzera i cambi accumulati), blocco durante la giornata. Le regole sono controllate sul server (funzioni `create_team`, `save_lineup`, `my_team_state`) e verificate da test sul database (`npm run db:test`, che annulla tutto alla fine) e da test dell'app (`npm test`, 45 test). Tutte le giornate hanno un orario di blocco (stimato alle 9:30 dove manca l'orario di partenza). Provata da Luca in Chrome il 25/10: creazione squadra e scelta formazione funzionano. Su richiesta di Luca, nella scelta atleti c'è un riepilogo fisso in alto: barra dei crediti (spesi/restanti) e 6 caselle (3 uomini, 3 donne) che si riempiono con iniziali e cognome; toccandole si toglie l'atleta. Le iniziali sono un segnaposto per future foto degli atleti.

- **Fase 6 (in corso):** lettore delle pagine FIS (`src/fis/parse.ts`): calendario (36 tappe), gare di una tappa con orario di partenza esatto e stato (annullata, risultati ufficiali), liste di partenza, classifiche con stato (DNF, DNQ, DSQ, DNS) e tempi di manche, punti di Coppa per stagione di un atleta. Testato su pagine vere di Sölden (53 test in tutto). Il robots.txt FIS permette di leggere `/DB/`. Le gare veloci (una sola manche) non sono ancora state provate su una pagina vera: si verifica alla prima discesa/superG (Copper Mountain, 28/11).
- **Import automatico FIS (26/10):** `npm run sync` (`scripts/sync-fis.ts`) collega le gare alla FIS (orari esatti, annullamenti, risultati ufficiali), aggiorna gli orari di blocco delle giornate future, legge liste di partenza e classifiche, collega gli atleti al codice FIS, aggiunge i nuovi (prezzo = media ultime due stagioni di Coppa del Mondo, minimo 5), salva i risultati e ricalcola i punti di atleti e squadre (`src/sync/season-scores.ts`, testato anche sul caso da 598). Registro delle esecuzioni nella tabella `sync_runs`. Provato sul database vero: Sölden (67 + 69 risultati, 136 punteggi), 31 atleti nuovi aggiunti (Vlhova, Bassino…). Aggiunte al calendario le Finali di Sun Valley (giornate 20 e 21, solo primi 15 a punti). GitHub Actions lo esegue ogni ora (`.github/workflows/sync-fis.yml`), appena Luca inserisce i secrets.
- **FIS sync attivo (04/11):** Luca ha inserito i secrets `SUPABASE_URL` e `SUPABASE_SECRET_KEY` su GitHub; la prima esecuzione manuale è andata a buon fine. Il progetto Supabase era in pausa per inattività ed è stato riattivato (il piano gratuito mette in pausa dopo una settimana senza uso: l'import orario dovrebbe evitarlo).
- **Versione web di prova (04/11, da completare):** pubblicazione automatica su EAS Hosting con GitHub Actions (`.github/workflows/deploy-web.yml`), a ogni modifica dell'app su `main` o a mano da "Actions" → "Deploy web" → "Run workflow". Indirizzo previsto: https://fantavalanga.expo.app. Si pubblica da GitHub perché dalle sessioni cloud di Claude i server Expo non sono raggiungibili. `scripts/web-routes.mjs` crea una pagina per ogni schermata, così i link diretti (es. /pick) funzionano anche ricaricando.
- 70 test in tutto.

## Decisioni prese con Luca
- Regole ambigue chiarite (DOUBLE, COMEBACK, DNQ e giuria, Finali, tetto giuria): SPEC §3.5.
- Listino automatico: nuovi atleti aggiunti leggendo le liste di partenza ufficiali FIS; prezzo = media delle ultime due stagioni, minimo 5, massimo 35 (SPEC §3.2).
- Eccezioni nel listino iniziale, solo queste tre: Brignone (20), Vonn (13), Hirscher (5).
- Ritirati tolti dal listino il 25/10 (cancellati da database e file dati; nessuno era in una squadra): Gut-Behrami, Pinturault, Théaux, Ryding, Hintermann, Baumann, Goldberg, Rochat, R. Seger, von Appen, Puchner, Štuhec, Bucik Jogan, Hählen, Direz, Ando, Wechner, Ager. Fonti: articoli di fine stagione di skiracing.com e TopSkiNews, più notizie singole. Listino: 283 atleti.
- Restano nel listino: Kilde (infortunato tutta la stagione, non ritirato: SPEC 3.9), Curtoni e Hütter (ultima stagione), Brignone/Vonn/Hirscher (eccezioni).
- Listino ordinato per popolarità: visite Wikipedia en/de/it/fr degli ultimi 60 giorni.
- Tutto deve funzionare senza interventi manuali; Luca può sempre correggere a mano.
- Squadra (25/10): niente cambi extra a pagamento, oltre i gratuiti solo con il jolly (1 a stagione, azzera i cambi accumulati); orari di blocco/sblocco, conteggio cambi, prima giornata e capitano confermati (SPEC §3.6).
- Bonus giuria: catalogo modificabile da Luca; i bonus già assegnati tengono i loro punti. Obiettivo: proposta automatica dalle foto Instagram FIS.

## Domande aperte
- Narvik (F DH 12/3 e F SG 13/3): nel calendario FIS non c'è. Da decidere se toglierle dal nostro calendario o aspettare.
- Versione web: Luca deve (1) creare un token su expo.dev (Account settings → Access tokens) e inserirlo su GitHub come secret `EXPO_TOKEN`; (2) inserire come secret `SUPABASE_PUBLISHABLE_KEY` la chiave pubblica di Supabase (Project Settings → API Keys, "publishable" o "anon"); (3) su Supabase, Authentication → URL Configuration: Site URL `https://fantavalanga.expo.app` e aggiungere `https://fantavalanga.expo.app/**` ai Redirect URLs (altrimenti il link nell'email non riporta all'app online); (4) avviare "Deploy web" a mano.
- Ora, sabato 24/10, è in corso la giornata 1 (Sölden): le squadre nuove partono dalla giornata 2 (Levi, blocco sab 14/11 alle 9:30).
- Ritirati: nessuna notizia certa (né ritiro né conferma) su Michael Matt, Straßer, Bailet, Nils Alphand, Vickhoff Lie; per ora restano. Con l'automazione FIS (fase 6) chi non compare mai nelle liste di partenza potrà essere segnalato.
- Calendario 2026/27 provvisorio: località da definire (F SL 22/12, F DH/SG 9-10/1), Narvik da confermare, Finali di Sun Valley senza date.
- Orari di partenza delle gare di Coppa (servono per il blocco squadre): arriveranno dai dati FIS.
- Instagram: serve un account Instagram "business" di Luca collegato a una pagina Facebook (Fase 6).
- Dati FIS: nessuna API ufficiale, si leggono le pagine del sito (fragile; caricamento CSV come riserva).
- Email di accesso: il servizio email incluso in Supabase manda poche email l'ora, solo agli indirizzi del team del progetto, e non permette di modificare il testo delle email (quindi niente codice a 6 cifre, serve per Expo Go sul telefono). Prima della lega pilota serve un servizio email esterno (es. Resend, gratuito per piccoli volumi): chiave e password le inserisce Luca.

## Prossimo passo
Fase 6: attivare GitHub Actions (secrets), poi pannello admin (bonus giuria e catalogo, DNF per infortunio, correzioni, registro delle esecuzioni) e visualizzazione dei punti nell'app.
