# Stato del progetto

Aggiornato: 24/10/2026, fine Fase 4 (accesso e listino).

## Fatto
- **Fase 1 (setup):** app Expo (TypeScript, Expo Router) che si apre nel browser, collegata a Supabase tramite `.env`, codice su GitHub (repository privato).
- **Fase 2 (punteggi):** modulo `src/scoring/` con calcolo per gara, settimana, capitano/vice, penalità cambi, formula prezzi. 32 test, incluso il caso SPEC da 598 punti (`npm test`).
- **Fase 3 (database):** 15 tabelle su Supabase con GRANT e policy RLS esplicite. Caricati 301 atleti (con prezzo e popolarità), 19 giornate, 83 gare (8 dei Mondiali di Crans-Montana con orari) e il catalogo dei 9 bonus giuria. I dati si rigenerano dai CSV in `supabase/seed-data` (`npm run seed:build`) e si ricaricano senza doppioni.
- **Fase 4 (accesso e listino):** app con tre schede (Listino, Squadra, Account). Listino visibile anche senza accesso, ordinato per popolarità, con ricerca e filtri (uomini/donne, disciplina, fascia di prezzo, nazione); provato nel browser, anche a larghezza telefono. Accesso senza password con il link nell'email (il campo per il codice a 6 cifre è già pronto, ma si attiva solo con un servizio email esterno). 38 test.
- **Accesso provato da Luca** con il link (24/10 alle 20:28): funziona; il link apre l'app nel browser dove si legge l'email (Chrome). Campo del codice nascosto finché non c'è il servizio email esterno.
- **Luca è admin** (ruolo assegnato il 24/10 con il suo via libera).

## Decisioni prese con Luca
- Regole ambigue chiarite (DOUBLE, COMEBACK, DNQ e giuria, Finali, tetto giuria): SPEC §3.5.
- Listino automatico: nuovi atleti aggiunti leggendo le liste di partenza ufficiali FIS; prezzo = media delle ultime due stagioni, minimo 5, massimo 35 (SPEC §3.2).
- Eccezioni nel listino iniziale, solo queste tre: Brignone (20), Vonn (13), Hirscher (5).
- Listino ordinato per popolarità: visite Wikipedia en/de/it/fr degli ultimi 60 giorni.
- Tutto deve funzionare senza interventi manuali; Luca può sempre correggere a mano.
- Bonus giuria: catalogo modificabile da Luca; i bonus già assegnati tengono i loro punti. Obiettivo: proposta automatica dalle foto Instagram FIS.

## Domande aperte
- Ritirati: Luca deve dire se qualcuno nel listino ha smesso (possibili da verificare: Gut-Behrami, Pinturault, Innerhofer).
- Calendario 2026/27 provvisorio: località da definire (F SL 22/12, F DH/SG 9-10/1), Narvik da confermare, Finali di Sun Valley senza date.
- Orari di partenza delle gare di Coppa (servono per il blocco squadre): arriveranno dai dati FIS.
- Instagram: serve un account Instagram "business" di Luca collegato a una pagina Facebook (Fase 6).
- Dati FIS: nessuna API ufficiale, si leggono le pagine del sito (fragile; caricamento CSV come riserva).
- Email di accesso: il servizio email incluso in Supabase manda poche email l'ora, solo agli indirizzi del team del progetto, e non permette di modificare il testo delle email (quindi niente codice a 6 cifre, serve per Expo Go sul telefono). Prima della lega pilota serve un servizio email esterno (es. Resend, gratuito per piccoli volumi): chiave e password le inserisce Luca.

## Prossimo passo
Fase 5: creazione e gestione squadra (nome, 6 atleti con budget 100 e 3+3, capitano/vice, cambi, blocco prima della giornata), con le regole controllate sul server.
