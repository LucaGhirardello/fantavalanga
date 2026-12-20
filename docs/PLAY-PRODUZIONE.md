# Google Play: accesso alla produzione (domanda dal 16/12/2026)

**20/12:** la dashboard mostra i 3 requisiti soddisfatti e il pulsante «Richiedi per la produzione» attivo. Build 13 caricata da Luca nel test chiuso il 20/12. Le risposte qui sotto sono aggiornate alla 13; le parti [da completare] le sceglie Luca.

Preparato il 14/12/2026. Il test chiuso è partito con 12 tester. La Play Console (controllata con Claude for Chrome il 14/12) mostrava:
- policy e contenuti dell'app a posto;
- **una sola release** (1.0.0, build 4, del 25/11);
- nessun feedback;
- Android vitals «Data unavailable» (troppo poche sessioni);
- 1 crash `CppException` in `react-native-reanimated` (worklets), su 1 utente.

Il rischio di un no viene dal test poco usato, non dalle policy. Prima della domanda conviene fare le 3 cose qui sotto.

## 1. Caricare la build 9 nel test chiuso (oggi o domani)

File da caricare: https://expo.dev/artifacts/eas/zbaVgoDlTlz44gikmIbF-bzKurkxM9SWvaLVGPnC6lo.aab

Play Console → FantaValanga → Test → **Test chiuso** → la traccia del test → **Crea nuova release** → carica il file .aab → nome della release `1.0.0 (9)` → note di rilascio (sotto) → Avanti → **Salva e pubblica** / Invia per la revisione.

- Si usa la **stessa traccia** del test e gli **stessi tester**: si cambia solo la versione installata. Il conteggio dei 14 giorni riguarda i tester iscritti al test, non la release. Per quanto ne so, un aggiornamento non lo azzera, ma prima di confermare controlla nella guida di Play.
- Non togliere tester e non cambiare l'elenco: con esattamente 12, se ne esce uno il conteggio si interrompe.
- La revisione di un aggiornamento nel test chiuso di solito richiede da qualche ora a 1-2 giorni.

**Note di rilascio (it-IT):**

```
<it-IT>
Novità della 1.0.0 (9), dalle prove dei tester:
- Corretta la chiusura improvvisa dell'app chiudendo un pannello
- Pannelli a tutto schermo
- Scheda squadra che non si apriva: corretta
- Carosello delle gare più fluido
- Classifica della gara più chiara (podio, bandiere, i tuoi atleti in alto)
- «I miei punti» rifatta e punti gara per gara di ogni squadra
- Foto delle leghe, nuovo logo
</it-IT>
```

## 2. Chiedere ai tester di usare l'app e mandare un feedback (14–16/12)

**Mandalo solo quando Google ha approvato la release 1.0.0 (9)** (Play Console → Test chiuso: stato «Disponibile» / «Available»). Prima, chi aggiorna trova ancora la build 4.

Messaggio da mandare su WhatsApp ai 12 tester:

```
Ciao! Grazie per provare FantaValanga 🎿
Ho appena pubblicato un aggiornamento (1.0.0 build 9) con le correzioni dalle vostre prove.
Vi chiedo 2 minuti entro il 16/12:
1) Aggiornate l'app dal Play Store e apritela: guardate la classifica di una gara, «I miei punti» e la vostra squadra.
2) Lasciate un commento, anche breve, da qui: https://play.google.com/apps/testing/com.fantavalanga.app
   (oppure dalla pagina di FantaValanga sul Play Store → «Invia feedback privato allo sviluppatore»)
Restate iscritti al test fino a quando l'app è sul Play Store. Grazie!
```

Il feedback lasciato dalla pagina del Play Store rimane registrato nella Play Console (Test → feedback). È la traccia che Google guarda.

## 3. Risposte al questionario (dal 16/12)

Play Console → Dashboard → «Richiedi l'accesso alla produzione». Le risposte qui sotto sono vere e verificabili nei documenti del progetto. Dove c'è **[da completare]**, scrivi solo quello che è successo davvero, per esempio quante persone hanno lasciato un feedback.

### Parte 1 – Il test chiuso

**Quanto è stato facile trovare tester?**
Scegli la risposta che corrisponde alla verità. Se hai usato amici e parenti, di solito è «Abbastanza facile» o «Né facile né difficile».

**Descrivi il coinvolgimento dei tester durante il test chiuso.**
> Il test chiuso è partito il 02/12 con 12 tester, amici e appassionati di sci, che lo hanno seguito per tutto il periodo [da completare: quanti l'hanno usata con regolarità]. Tutti hanno creato una squadra, alcuni sono entrati in una lega privata con il link d'invito. In parallelo abbiamo provato l'app su iPhone con TestFlight, con lo stesso codice. Abbiamo fatto prove guidate il 23/11, il 24/11, il 01/12 e il 02/12 e poi le abbiamo usate durante le gare vere di Coppa del Mondo di dicembre (Beaver Creek). Abbiamo seguito l'andamento dei punteggi e i crash nei report di App Store Connect e della Play Console.

**Riassumi i feedback ricevuti e come li avete raccolti.**
> I feedback li abbiamo raccolti soprattutto con messaggi diretti e screenshot su WhatsApp, durante prove guidate, e con i report di crash di App Store Connect e Play Console [da completare: e dal modulo di feedback del Play Store, se qualcuno lo ha usato]. Problemi segnalati:
> - l'app si chiudeva quando si chiudeva un pannello trascinandolo;
> - alcuni pannelli si aprivano a metà schermo;
> - la scheda di una squadra non si apriva su Android;
> - lo scorrimento del carosello delle gare andava a scatti su Android;
> - una bandiera era disegnata a metà;
> - la classifica di una gara e la pagina «I miei punti» erano poco chiare;
> - non si capiva perché una squadra avesse pochi punti, perché non si vedeva il dettaglio del capitano.
>
> Richieste: poter mettere una foto alla propria lega e accedere con Google in modo più rapido.

### Parte 2 – L'app

**Chi è il pubblico dell'app?**
> Adulti italiani appassionati di sci alpino che seguono la Coppa del Mondo e vogliono giocare con gli amici. L'app non è pensata per bambini.

**Come porta valore agli utenti?**
> FantaValanga è un fantasy game gratuito sulla Coppa del Mondo di sci alpino, senza pubblicità e senza acquisti. Ogni giocatore sceglie 6 sciatori (3 donne e 3 uomini) con un budget di 100 fiocchi e un capitano che vale doppio. I punti arrivano dai risultati veri delle gare, aggiornati in automatico. Si gioca in leghe private con gli amici e in una classifica generale. Il gioco rende più coinvolgente seguire ogni gara della stagione, anche quelle meno note, e crea occasioni di sfida fra amici.

**Quante installazioni prevedete nel primo anno?**
Scegli la fascia realistica. Per un gioco gratuito di nicchia, promosso con il passaparola, di solito è la fascia più bassa o la seconda.

### Parte 3 – Pronti per la produzione

**Cosa avete cambiato in base a quello che avete imparato nel test chiuso?**
> Abbiamo pubblicato più aggiornamenti; l'ultima versione nel test chiuso è la 1.0.0 (13). Abbiamo corretto:
> - il crash che chiudeva l'app chiudendo un pannello, un errore nelle animazioni (react-native-reanimated) che compariva anche nei report di crash;
> - la scheda della squadra che non si apriva su Android;
> - lo scorrimento a scatti del carosello delle gare;
> - le bandiere disegnate a metà.
>
> Pannelli sempre a tutto schermo. Abbiamo rifatto la classifica della gara (podio, bandiere, i tuoi atleti in evidenza, spiegazione dei bonus) e la pagina dei punti, e aggiunto il dettaglio dei punti gara per gara di ogni squadra. Abbiamo aggiunto le foto delle leghe, semplificato l'accesso con Google, attivato le notifiche su Android, aggiunto le lingue tedesco, ladino, francese, sloveno e inglese e una sezione per mandarci un feedback dall'app.

**Come avete deciso che l'app è pronta per la produzione?**
> - Dopo le correzioni i tester non hanno più segnalato chiusure improvvise, e nei report di crash di App Store Connect non risultano più crash dalle build successive alla correzione.
> - L'app ha funzionato durante le gare vere di Coppa del Mondo, con il calcolo automatico dei punti.
> - Il calcolo dei punti e le regole del gioco sono coperti da oltre 230 test automatici.
> - Abbiamo fatto una prova di carico con 5.000 squadre e 1.000 utenti collegati, senza errori.
> - La stessa versione è già usata su iPhone con TestFlight.
> - Abbiamo completato le dichiarazioni sui contenuti, l'informativa privacy e la cancellazione dell'account dall'app.

## Se Google dice di no
Non è una sanzione. Si fa un altro test chiuso di 14 giorni con almeno 12 tester e poi si rifà la domanda, perdendo 2-3 settimane. Intanto il sito fantavalanga.com e l'app iPhone restano disponibili.
