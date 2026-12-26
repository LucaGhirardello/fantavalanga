# Release di produzione su Google Play (bozza, da confermare con Luca)

Accesso alla produzione concesso da Google il 21/12/2026. **Non pubblicare senza l'ok di Luca.**

> **Superata (25/12/2026):** la prima versione in produzione è stata la 14 (23/12). La **16** è stata inviata alla revisione di Google il 25/12 come aggiornamento, al 100%, con note brevi in italiano e inglese (stato in `docs/STATO.md`). Il resto di questo file è la bozza di allora.

## Cosa caricare
- Build **15** (Android, .aab) con «Segnala» e «Blocca», la stessa versione dell'iPhone.
- Prima nel test chiuso (Alpha), poi «Promuovi la release» → Produzione, così i tester la provano qualche ora prima.

## Impostazioni proposte
- Paesi: tutti quelli disponibili (come su App Store), oppure solo Italia, Austria, Svizzera, Germania, Francia e Slovenia se Luca preferisce partire piccolo.
- Rilascio graduale (staged rollout): 20% il primo giorno, poi 100% se non ci sono crash nuovi.
- Prezzo: gratis. Nessun acquisto in-app, nessuna pubblicità.

## Note di rilascio (max 500 caratteri per lingua)
- it-IT: Prima versione pubblica di FantaValanga! Crea la tua squadra di 6 sciatori (3 uomini e 3 donne) della Coppa del Mondo, scegli il capitano e sfida gli amici nelle leghe. Punti automatici dai risultati ufficiali. Novità: puoi segnalare nomi o foto offensivi e bloccare un giocatore dalla sua scheda.
- en-US: First public release of FantaValanga! Build your team of 6 World Cup skiers (3 men, 3 women), pick a captain and challenge friends in leagues. Points come automatically from official results. New: report offensive names or photos and block a player from their team card.
- de-DE: Erste öffentliche Version von FantaValanga! Stell dein Team aus 6 Weltcup-Skifahrern (3 Männer, 3 Frauen) zusammen, wähle den Kapitän und fordere Freunde in Ligen heraus. Punkte automatisch aus den offiziellen Ergebnissen. Neu: beleidigende Namen oder Fotos melden und Spieler blockieren.
- fr-FR: Première version publique de FantaValanga ! Crée ton équipe de 6 skieurs (3 hommes, 3 femmes) de Coupe du monde, choisis ton capitaine et défie tes amis dans des ligues. Points automatiques à partir des résultats officiels. Nouveau : signale les noms ou photos offensants et bloque un joueur.
- sl-SI: Prva javna različica FantaValange! Sestavi ekipo 6 smučarjev (3 moški, 3 ženske) svetovnega pokala, izberi kapetana in izzovi prijatelje v ligah. Točke samodejno iz uradnih rezultatov. Novo: prijavi žaljiva imena ali fotografije in blokiraj igralca.

## Prima di premere «Pubblica»
- Controllare in Play Console che la nuova classificazione IARC (arrivata il 23/12) e la «Sicurezza dei dati» siano a posto (docs/STORE-TESTI.md, sezione 5).
- Controllare che la scheda dello Store (testi, screenshot, icona) sia completa.
