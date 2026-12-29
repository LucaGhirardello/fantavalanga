# Testi e moduli per App Store e Google Play (L6) – BOZZA da far controllare a Luca

Preparata il 21/11/2026. Regole del lancio: niente premi; niente loghi FIS, foto di atleti o «Coppa del Mondo» usata come marchio (si può citare per descrivere di cosa parla il gioco); nomi e bandiere degli atleti sì.

## 1. Nome e sottotitolo
- **Nome** (App Store e Play, max 30 caratteri): `FantaValanga`
- **Sottotitolo App Store** (max 30 caratteri). La proposta del piano, «Il fanta della Coppa del Mondo di sci», ha 37 caratteri: troppo lunga. Tre alternative:
  1. `Il fanta dello sci alpino` (25) – **consigliata**: chiara e corta, e chi cerca «fanta» e «sci» la trova;
  2. `Fantasy sci con gli amici` (25) – punta sulla lega;
  3. `Sfida gli amici sulla neve` (26) – più simpatica, meno chiara.

## 2. App Store
**Testo promozionale** (max 170, si cambia senza nuova versione):
> Val Gardena e Alta Badia sono qui: fai la tua squadra di 6 sciatori, scegli il capitano e sfida gli amici nella tua lega. Gratis.

**Descrizione:**
> FantaValanga è il fantasy game gratuito dello sci alpino: segui le gare della Coppa del Mondo e sfida gli amici.
>
> COME SI GIOCA
> • Hai 100 fiocchi per comprare 6 sciatori: 3 donne e 3 uomini.
> • Scegli il capitano: i suoi punti valgono doppio.
> • Gli sciatori fanno punti con i risultati veri: piazzamento, rimonte, prime volte a punti, gare in casa.
> • Prima di ogni giornata di gare puoi fare un cambio.
>
> GIOCA CON GLI AMICI
> • Crea una lega e invita gli amici con un link o un QR.
> • Classifica della lega, classifica generale, classifica del mese e speciale Mondiali.
> • La Super Lega: la classifica delle leghe.
>
> SEMPRE AGGIORNATO
> • Calendario con gli orari italiani e dove vedere le gare.
> • Punti quasi in diretta durante le gare.
> • Avvisi prima della chiusura della squadra e quando arrivano i punti.
>
> FantaValanga è un gioco gratuito tra appassionati, senza premi e senza acquisti. Non è collegato alla FIS né agli organizzatori delle gare.

**Parole chiave** (max 100 caratteri, separate da virgola, senza ripetere il nome):
`fantasy sci,fantasci,sci alpino,fanta,lega,amici,slalom,gigante,discesa,superg,neve,fantacalcio` (95)

- **Categoria:** Sport (secondaria: nessuna).
- **URL di supporto:** `https://fantavalanga.com` (con l'email di contatto nella pagina Privacy). **URL privacy:** `https://fantavalanga.com/privacy`.
- **Copyright:** `2026 Luca Ghirardello`.

## 3. Google Play
- **Titolo:** `FantaValanga`
- **Descrizione breve** (max 80): `Il fantasy game gratuito dello sci alpino: 6 sciatori, un capitano, gli amici` (77)
- **Descrizione completa:** la stessa dell'App Store.
- **Categoria:** Sport. **Tag:** Sport invernali, Fantasy sport (se disponibili).
- **Email di contatto:** `info@fantavalanga.com` (decisa da Luca il 23/11; inoltrata alla sua Gmail con Cloudflare Email Routing).

## 4. Età
- **Apple:** tutte le risposte «Nessuno» (niente violenza, niente gioco d'azzardo, niente contenuti generati dagli utenti visibili a sconosciuti, tranne nomi di squadre e leghe) → **4+**. Alla domanda «Contests» (concorsi): **No**, non ci sono premi.
- **Google (questionario IARC):** categoria «Gioco»? No: «Altro tipo di app» → Sport/intrattenimento; nessun acquisto, nessun premio, nessuna interazione tra utenti oltre a nomi di squadre e leghe → **PEGI 3**.
- **Pubblico di destinazione (Google):** 18+ (consigliato: evita i requisiti delle app per bambini).

## 5. Dati raccolti (etichette privacy Apple e «Sicurezza dei dati» Google)
Quello che l'app raccoglie davvero:

| Dato | Perché | Obbligatorio | Collegato all'utente | Condiviso con terzi |
|---|---|---|---|---|
| Email | Account e accesso | Sì | Sì | No (solo i fornitori che lo gestiscono per noi: Supabase, Brevo) |
| Id utente | Funzionamento dell'app | Sì | Sì | No |
| Nome della squadra, nomi delle leghe | Funzionamento del gioco | Sì | Sì | No (visibili agli altri giocatori in classifica) |
| Foto della squadra | Funzionamento del gioco | No (facoltativa) | Sì | No |
| Token del telefono per gli avvisi | Notifiche | No (si possono negare) | Sì | No (Expo/Apple/Google li usano solo per consegnare) |
| Rapporti sugli errori (Sentry) | Diagnostica | Sì, automatico | Sì (solo l'id utente) | No |

- **Tracciamento (Apple):** **No**. Niente pubblicità, niente analisi di terze parti, niente dati venduti.
- **Apple, categorie da spuntare:** Informazioni di contatto → Indirizzo email; Contenuti dell'utente → Foto, Altri contenuti dell'utente; Identificatori → ID utente, ID dispositivo (token degli avvisi); Diagnostica → Dati sugli arresti anomali. Scopo di tutti: «Funzionalità dell'app» (gli errori: anche «Analisi»? No: solo «Funzionalità dell'app»).
- **Google:** dati criptati in transito: **Sì**. Si può chiedere la cancellazione: **Sì**, nell'app (Profilo → Elimina account) e su `https://fantavalanga.com/elimina-account`.

## 6. Note per i revisori (da completare all'invio)
> FantaValanga è un fantasy game gratuito sullo sci alpino, senza premi né acquisti. Per entrare si usa un link o un codice via email, oppure Google/Apple. Per la revisione abbiamo creato un account demo con email e password: [credenziali solo qui, nel modulo dello store]. L'account ha già una squadra e una lega. Elimina account: Profilo → Elimina account.

L'account demo (L3) lo preparo prima dell'invio. Le credenziali le scrive Luca solo nel modulo dello store: mai nel repository.

## 7. Screenshot (fatti il 02/12)
Fatti da Claude Code con il browser automatico sul sito vero, account demo «Squadra Demo» (GitHub → Actions → «Store screenshots» → Run workflow per rifarli; script `scripts/store-screenshots.mjs`). I PNG finiscono nel branch `store-screenshots-out` (cartella `store-screenshots/`) e, per 7 giorni, tra gli artifact della run.
- `ios/` e `ios-captioned/`: iPhone 6,9", 1320×2868 (va bene anche per 6,5": App Store Connect li ridimensiona).
- `android/`: telefono Android, 1200×2400. `android-captioned/`: 1350×2400 (9:16), perché ora Google Play accetta solo schermate 16:9 o 9:16 (dal 26/12; prima erano 1200×2400 e Play non le prendeva). Per essere promossa da Google l'app deve avere almeno 4 schermate con almeno 1080 px per lato.
- `play-feature-graphic.png` (1024×500) e `play-icon-512.png` (512×512) per Google Play.
Le versioni `-captioned` hanno il titolo sopra (da caricare negli store); le altre sono le schermate nude.
Ordine e titoli: 1 «6 sciatori: 3 donne e 3 uomini» · 2 «Componi la squadra con 100 fiocchi» · 3 «Il capitano vale doppio» · 4 «Segui le gare e i tuoi punti» · 5 «Sfida gli amici nella tua lega» · 6 «Calendario con gli orari italiani» · 7 «Presenta la tua squadra».
