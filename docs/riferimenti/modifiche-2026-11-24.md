# FantaValanga — Modifiche da fare

Data: 24/11/2026 · Fonte: test di Luca su app e web (Android + iPhone), video e screenshot allegati.
Riferimento di layout: Apple Human Interface Guidelines (tab bar, safe area, modali di conferma).

Priorità: **P0** = blocca l'uso / sembra una truffa · **P1** = brutto da vedere o regola sbagliata · **P2** = miglioria

---

## 1. Login con Google: compare il dominio Supabase — P0

**Problema:** con "Accedi con Google" la schermata di Google mostra ancora la stringa lunga `xxxx.supabase.co` ("Continua su …"). Sembra una truffa. Doveva sparire una volta in produzione.

**Da fare:**
- Google deve mostrare **FantaValanga / fantavalanga.com**, mai `supabase.co`.
- Opzioni (in ordine di preferenza):
  1. **Custom domain Supabase** (es. `auth.fantavalanga.com`) e redirect URI OAuth aggiornato in Google Cloud Console.
  2. In alternativa, login con **Google Identity Services / Sign in with Google nativo** e `supabase.auth.signInWithIdToken()`: il popup resta sul dominio fantavalanga.com.
- In Google Cloud Console → schermata consenso OAuth: nome app "FantaValanga", logo, dominio autorizzato `fantavalanga.com`, link privacy/termini, stato **In produzione** (verificato).
- Nell'app nativa usare il login Google nativo (Android Credential Manager / iOS Google Sign-In), non una webview.

**Accettazione:** dal web, da Android e da iPhone, in nessun passaggio del login compare `supabase.co`.

---

## 2. App lenta, va a scatti — P0

**Problema:** scroll e transizioni rallentati (vedi video).

**Da fare:**
- Profilare su un Android di fascia media (Chrome DevTools → Performance, CPU 4x slowdown).
- Sospetti principali da verificare:
  - `backdrop-filter: blur()` sulle card "vetro" sopra lo sfondo animato (molto costoso su Android): ridurre o sostituire con sfondo semitrasparente pieno.
  - Sfondo animato (neve, sciatori, seggiovia) che ridisegna a ogni frame anche durante lo scroll: metterlo in un layer separato (`transform`, `will-change`), fermarlo durante lo scroll e quando la pagina non è visibile.
  - Rispettare `prefers-reduced-motion`.
  - Liste lunghe (classifiche): render solo delle righe visibili o paginazione.
- Obiettivo: **60 fps** stabili su scroll e cambio tab.

**Accettazione:** scroll fluido su Classifiche e Squadra su Android, senza scatti visibili.

---

## 3. Link d'invito alla lega — P0

**Problemi:**
- Aprendo il link d'invito si finisce su una pagina bloccata: non si va né avanti né indietro.
- Se l'app è installata, il link non propone di aprirla.
- Con più account non è chiaro con quale si sta entrando nella lega.

**Da fare:**
- **Deep link verso l'app:** Universal Links iOS (`apple-app-site-association`) e Android App Links (`assetlinks.json`) per `fantavalanga.com/league/*`, package `com.fantavalanga.app`. Se l'app c'è si apre l'app, altrimenti il web.
- **Flusso d'invito:**
  1. Non loggato → login → si torna all'invito (conservare il codice durante il login).
  2. Loggato → schermata di conferma: «Stai entrando in **[Nome lega]** come **[nome / email account]**» con pulsanti **Entra nella lega** e **Cambia account**.
  3. Dopo l'ingresso → si va alla lega (o alla creazione squadra se manca).
  4. Codice non valido / lega piena / già iscritto → messaggio chiaro + pulsante per tornare alla Home.
- La pagina d'invito deve sempre avere un **Indietro** funzionante e la tab bar (o un pulsante chiaro per uscire).

**Accettazione:** il link si apre nell'app se installata; si vede sempre con quale account si entra; non si resta mai bloccati.

---

## 4. Tab bar in basso (Squadra, Leghe, Classifiche, Gare, Profilo) — P1

**Problemi:**
- Il pallino/evidenziazione della tab attiva **non è centrato** sull'icona e sull'etichetta.
- Le liste (es. Classifiche) scorrono **sotto** la tab bar e si vedono attraverso.
- La tab bar si **sovrappone** alla barra di navigazione di Android (home, indietro).

**Da fare (secondo Apple HIG):**
- Evidenziazione della tab attiva centrata sia in orizzontale sia in verticale, uguale per tutte le tab.
- Tab bar **ancorata in fondo**, a tutta larghezza, con sfondo **opaco** (o blur ben coperto) e bordo/ombra in alto. Il contenuto non deve vedersi attraverso.
- Il contenuto di ogni pagina finisce **sopra** la tab bar: `padding-bottom` = altezza tab bar + `env(safe-area-inset-bottom)`.
- Gestire le safe area: `viewport-fit=cover` nel meta viewport, `padding-bottom: env(safe-area-inset-bottom)` sulla tab bar. Nell'app nativa: edge-to-edge con insets di sistema su Android, safe area su iOS.
- Altezza minima delle aree toccabili: 44 pt.

**Accettazione:** su Android con navigazione a 3 tasti e a gesti, e su iPhone con Dynamic Island, la tab bar non tocca mai i controlli di sistema e nessuna lista si vede sotto.

---

## 5. Home squadra (es. "Valanga Rosa") — P1

- **Togliere** il blocco "50 punti nell'ultima gara".
- **Tenere** il nome della squadra e sotto la posizione in lega ("1° in Lega 1").
- Il resto va bene così.

---

## 6. Regola sui cambi della squadra — P1

**Problema:** oggi i cambi si salvano da soli e si possono annullare e rifare (screenshot: "Cambi fatti: 2" con limite di 1, "annulla uno dei cambi").

**Regola corretta:**
- **Prima della prima gara dopo l'iscrizione:** cambi illimitati, si può rifare tutta la squadra.
- **Dopo:** **1 cambio** per finestra tra una gara e l'altra (non si accumula). Una volta confermato è **definitivo**: niente annulla, niente secondo cambio fino alla finestra successiva.

**Da fare:**
- Niente salvataggio automatico dei cambi: pulsante esplicito **Conferma cambio**.
- Prima di salvare, una **modale di conferma**: «Sei sicuro? Il cambio è definitivo e non potrai farne altri fino alla prossima gara.» con **Conferma** e **Annulla**.
- Dopo la conferma: modifica bloccata, pulsante "Modifica la squadra" disabilitato con scritta tipo «Cambio già usato — prossimo cambio dopo [gara]».
- Fare il controllo **anche lato server** (database), non solo nell'interfaccia.
- Correggere il bug del contatore "Cambi fatti: 2".

**Accettazione:** dopo la prima gara si può fare un solo cambio per finestra, con conferma, e non si può annullare né ripetere (nemmeno chiamando direttamente il backend).

---

## 7. Invito "Aggiungi alla schermata Home" — P2

**Va bene com'è** (grafica e posizione attuale). In più:
- Mostrarlo **solo da browser web**, mai nell'app nativa né quando FantaValanga è già aperta da icona in Home (`display-mode: standalone` / `navigator.standalone`).
- Aggiungere una voce **"Aggiungi alla schermata Home"** nella sezione **Profilo**, anche questa solo da browser web.

---

## 8. Classifiche vuote — P2

- Dove compare "Ancora nessun punto in questa classifica" (es. Coppa del Mondo → Donne → SuperG), usare la **stessa animazione del gatto** già usata negli altri stati vuoti («le prime tracce arriveranno…»).
- Applicarla a **tutti** gli stati vuoti dell'app (classifiche, leghe, gare), così sono uguali ovunque.

---

## Checklist di verifica finale

- [ ] Login Google senza `supabase.co` (web, Android, iOS)
- [ ] Scroll fluido su Android medio
- [ ] Link d'invito: apre l'app, mostra l'account, mai bloccato
- [ ] Tab bar centrata, opaca, sopra le safe area, liste che non passano sotto
- [ ] Home squadra senza "punti nell'ultima gara"
- [ ] Cambi: illimitati prima della prima gara, poi 1 definitivo con conferma, controllo lato server
- [ ] "Aggiungi alla Home" solo da web, anche nel Profilo
- [ ] Animazione del gatto in tutti gli stati vuoti
