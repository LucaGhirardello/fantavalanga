# Stato del progetto

Aggiornato: 24/10/2026, fine Fase 3 (database).

## Fatto
- **Fase 1 (setup):** app Expo (TypeScript, Expo Router) che si apre nel browser, collegata a Supabase tramite `.env`, codice su GitHub (repository privato).
- **Fase 2 (punteggi):** modulo `src/scoring/` con calcolo per gara, settimana, capitano/vice, penalità cambi, formula prezzi. 32 test, incluso il caso SPEC da 598 punti (`npm test`).
- **Fase 3 (database):** 15 tabelle su Supabase con GRANT e policy RLS esplicite. Caricati 301 atleti (con prezzo e popolarità), 19 giornate, 83 gare (8 dei Mondiali di Crans-Montana con orari) e il catalogo dei 9 bonus giuria. I dati si rigenerano dai CSV in `supabase/seed-data` (`npm run seed:build`) e si ricaricano senza doppioni.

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

## Prossimo passo
Fase 4: accesso con email (magic link) e listino atleti nell'app, ordinato per popolarità.
