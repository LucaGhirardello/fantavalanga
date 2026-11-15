# FantaValanga – modifiche da fare (aggiornato da Luca il 16/11/2026)

Ciao Claude Code. Qui sotto trovi tutte le modifiche all'app decise da Luca. **Questa versione sostituisce quella del 7/11.** La novità principale è che **il pixel art è annullato**: tutta la grafica passa a uno stile illustrato vettoriale (SVG). Leggi tutto prima di iniziare.

## Cosa cambia rispetto alla versione del 7/11
Se hai già fatto qualcosa della versione precedente, ecco cosa rifare o togliere:
- **Via il pixel art.** Togli:
  - la cartella `assets/pixel/`;
  - il font Press Start 2P;
  - `image-rendering: pixelated` e ogni sprite PNG.

  Al loro posto usa i disegni SVG di `assets/grafica/`: regole nella sezione "Stile illustrato".
- **A1** Scelta squadra: niente più sciatore che scappa e bandiera che sventola. Lo sciatore resta nella casella, fa un saltello e prende i colori della nazione.
- **A4** Budget: la barra è percorsa da un gatto delle nevi che batte la pista.
- **A7** Presentazione: scena al tramonto rosa, non più di notte.
- **A8** Stemmi annullati: al loro posto la **foto della squadra**.
- **E1** Benvenuto: nuove 4 schermate.
- **E4** "Nessuna lega": niente addetto con "RIEMPITE!"; lo sciatore è da solo sulla seggiovia, con un titolo nuovo.
- **S7** Caricamento: palla di neve che rotola (definitiva, non più segnaposto).
- **Nuovo:** sfondi illustrati per ogni weekend di gara nella schermata Squadra, e bandiere SVG corrette per tutte le 30 nazioni del database.
- **Nuovo:** schermata Squadra con la proposta A, "Il numero gigante sopra la montagna".

## Come lavorare
1. **Leggi prima** `CLAUDE.md`, `docs/SPEC.md` e `docs/STATO.md`.
2. **Aggiorna la documentazione:**
   - in `docs/SPEC.md` aggiungi (o riscrivi) la sezione "Esperienza e grafica" con le regole di questo file;
   - in `docs/STATO.md` aggiungi le ondate come fasi, con una casella per ogni voce, e togli tutto ciò che riguarda il pixel art.
3. **Lavora per ondate**, prima tutta l'Ondata 1. Fai un commit per ogni voce (es. `feat(A1): scelta squadra con sciatori illustrati`). Lancia i test esistenti a ogni passo e non rompere punteggi, regole squadra, classifiche e leghe.
4. **Database:** ogni modifica va in una nuova migrazione in `supabase/migrations/`. La applica Luca da GitHub → Actions → "DB migrate" (prima controllo, poi apply), quindi scrivigli quando serve.
5. **Sicurezza:** la chiave segreta di Supabase non va mai nell'app né nel codice. Le chiavi nuove (es. notifiche push, accesso Google) vanno nei secret di GitHub o di Supabase: dimmi quali servono e le inserisce Luca.
6. **Domande:** se qualcosa non è chiaro o richiede una scelta, scrivi la domanda in `docs/STATO.md` e vai avanti con il resto.
7. **Alla fine di ogni ondata** pubblica l'app con `deploy-web` e fai a Luca un riepilogo di cosa provare.

**Scadenze.** La lega di prova parte il **1/2/2027** (Mondiali di Crans-Montana). L'Ondata 1 deve essere online **entro metà gennaio**.

## Asset grafici
Luca copia il contenuto di `fantavalanga-grafica.zip` in **`assets/grafica/`**. Leggi `assets/grafica/LEGGIMI.txt`. Dentro trovi:
- **`riferimenti/stile-illustrato.html`:** la pagina con tutti i **prototipi funzionanti** (A1, A4, A7, E1, E4, A8, S7). Aprila nel browser. Il codice JavaScript in fondo alla pagina è la fonte di verità dei disegni: le funzioni sono elencate più sotto.
- **`riferimenti/sfondi/index.html`:** gli sfondi di tutti i weekend di gara, con le regole.
- **`riferimenti/schermata-squadra.html`:** la schermata Squadra. Si fa la **proposta A**, "Il numero gigante sopra la montagna". Le altre due della pagina non servono.
- **`sfondi/<luogo>.svg`:** 36 scene, cioè 34 località, più `normale` per i giorni senza gare e `altabadiaN` per lo slalom in notturna.
  - `sfondi/sfondi.json` contiene per ogni scena la descrizione, il colore dei pannelli di vetro (`gl`) e quello della barra delle schede (`bar`).
  - Contiene anche il calendario settimana per settimana, con la scena da usare.
- **`bandiere/<CODICE>.svg`** (codice FIS maiuscolo, es. `SUI.svg`): le bandiere corrette delle 30 nazioni del database, tutte nello stesso riquadro 3:2. Ci sono anche `flags.json` (gli stessi SVG come testo) e `flags.css` (classi `.f-xxx` con data-URI, per il web).
- **`sciatore/`:** lo sciatore definitivo ("Bicolore") come SVG fermi, utili per controllo e anteprime:
  - `uomo.svg` e `donna.svg` (colori neutri);
  - `nazioni/<codice>-uomo|donna[-capitano].svg` (codice minuscolo, es. `ita-donna.svg`);
  - `pose/<posa>.svg`.
- **`disegni/`:**
  - `gatto-delle-nevi.svg` e `gatto-con-pista-battuta.svg`;
  - `caricamento-palla-di-neve.svg`, animato in SMIL e già pronto per il web.

## Stile illustrato (vale per tutta l'app)
- **Tutto vettoriale.** Disegni in SVG con `react-native-svg`. Niente PNG per le illustrazioni, tranne le icone dell'app.
- **Linguaggio del gatto delle nevi.** È il riferimento scelto da Luca: tutti i disegni devono stare bene accanto a lui.
  - Forme un po' squadrate, colori pastello, linee sottili solo nei dettagli.
  - Ogni pezzo è un solido con tre toni: davanti il colore pieno, sopra più chiaro, il lato più scuro.
  - Prospettiva obliqua: la profondità va in alto a destra, con `pr(x, h, z) = [x + z*0.3, -h - z*0.85]`.
- **Lo sciatore** (variante "Bicolore" del piumino, scelta da Luca):
  - giaccone imbottito a fasce orizzontali, fondo della giacca più scuro con una riga bianca;
  - pantaloni **dello stesso colore della giacca** (tono scuro), mai bianchi;
  - berretto chiaro col risvolto color panna e il pompon bianco, maschera con la lente azzurra;
  - scarponi scuri e bastoncini;
  - sci gialli quando i colori sono neutri, scuri con i colori di una nazione;
  - le donne hanno la coda di cavallo castana.

  **Colori:**
  - **Finché non c'è un atleta**, tutti gli uomini sono uguali in blu pastello (giacca #5B8FE8, scuro #3F6FC4) e tutte le donne uguali in rosa pastello (giacca #F284B6, scuro #D45F96).
  - **Con un atleta**, lo sciatore prende i colori della sua nazione (tabelle `SUIT` e `SUIT_X` nel codice: giacca, scuro, righe, berretto).
  - **Il capitano** ha la "C" su un'etichetta gialla sul petto (`capBadge`).
- **Fai un generatore, non dei file fermi.** Porta in TypeScript il generatore della pagina, per esempio in `src/grafica/`, così lo sciatore si colora da codice per qualsiasi nazione e posa. Funzioni da portare da `riferimenti/stile-illustrato.html`:
  - Sciatore e colori:
    - `skPuff2` con la configurazione `PV.U8`;
    - `colorsFor`, `SUIT`, `SUIT_X`, `PASTEL`, `shadeC`;
    - le pose `POSE` (stand, ready, tuck, wobble, flail, sit) e `lerpPose`.
  - Aiuti di disegno:
    - `P3`, `prismS`, `capsule`, `rectS`, `ngon`, `polyS`, `lineS`;
    - `sleeve`/`elbowOf`, `bootS`, `skiS`, `poleS`, `gloveS`, `ponytail`;
    - `faceP`, `gogP`, `beanieP`, `bandOn`, `capBadge`.
  - Gatto e pista: `catSvg`, `groomBand`, `cat` (budget).
  - Schermate:
    - `drawA1` e le animazioni CSS `idle`/`hop`/`popin`;
    - `drawA7`, `drawE1`, `bonusFrame` (la caduta);
    - `drawE4`, il caricamento `ld1`, `drawFoto`.

  Gli SVG in `sciatore/` servono per verificare che il porting dia lo stesso risultato.
- **Animazioni:** usa `react-native-reanimated` o `Animated`, con movimenti morbidi e senza scatti.
  - Rispetta sempre "Riduci movimento": senza animazione si vede la scena ferma, nella posa finale.
  - Restano valide le regole iOS (S1–S6, S8) della versione precedente, ripetute qui sotto.

## Ondata 1 – prima della lega di prova

### Stile iPhone (vale per tutta l'app)
- **S1 Base grafica iOS.**
  - Carattere di sistema (`-apple-system`), con la scala iOS 34 / 22 / 17 / 15 / 13 / 12.
  - Fondo #F2F2F7 con schede bianche, griglia da 8, margini laterali 16, angoli 16–20.
  - Colori del marchio provvisori finché non si sceglie il logo: blu notte #0E2240, ghiaccio #8FD3F4. Il rosso solo per errori e malus, il verde solo per i punti guadagnati.
- **S2 Titoli grandi** che scorrendo si rimpiccioliscono al centro di una barra traslucida.
- **S3 Barra delle schede** a capsula di vetro sospesa (sfocatura), con una pillola che scivola sulla scheda attiva; scorrendo si restringe alle sole icone. Le schede sono: Squadra, Gare, Classifiche, Leghe, Profilo. La scheda Punti entra in Squadra.
  - Nei weekend di gara la barra prende la tinta `bar` dello sfondo del weekend.
- **S4 Dettagli in pannelli dal basso** (bottom sheet con maniglia, a metà o a tutto schermo, si chiudono trascinando giù), con il fondo che si scurisce.
- **S5 Animazioni a molla:** pulsanti e schede scendono al 97% al tocco, le righe delle classifiche scivolano al nuovo posto. Con "Riduci movimento" solo dissolvenze.
- **S6 Modalità scura automatica**, più la scelta chiaro/scuro/automatico nel Profilo.
- **S7 Niente rotelline.**
  - Salvataggio ottimistico: mostra subito il risultato e torna indietro con un messaggio chiaro se fallisce.
  - Per i caricamenti **niente sagome grigie**: usa la **palla di neve che rotola e cresce lungo il pendio** (`disegni/caricamento-palla-di-neve.svg`, prototipo S7). È definitiva.
- **S8 Accessibilità:** il testo segue la dimensione scelta nel telefono, tocchi di almeno 44 pt, contrasto in chiaro e scuro, etichette per i lettori di schermo.

### Schermata Squadra e sfondi dei weekend
- **H1 Schermata Squadra, proposta A, "Il numero gigante sopra la montagna"** (vedi `riferimenti/schermata-squadra.html`, prima proposta):
  - in alto i punti di oggi, enormi e sottili, sopra il paesaggio con la neve che cade;
  - sotto, pannelli di vetro che lasciano vedere il paesaggio;
  - la striscia "Oggi si gara" con manche, pettorali dei tuoi atleti e risultati;
  - la squadra come elenco, una riga per atleta con la bandiera SVG nuova e la barretta dei punti;
  - nessuna icona in alto a destra.

  Lo sfondo **non è più una foto**: è la scena SVG del weekend (H2). Il cielo può cambiare da solo: alba la mattina di gara, notte la sera, rosa quando sei primo nella lega. Cura la leggibilità su ogni sfondo.
- **H2 Sfondi dei weekend di gara.** Le regole sono in `sfondi/sfondi.json` e in `riferimenti/sfondi/index.html`:
  - **Quando:** dal giorno della prima gara della settimana fino alla sera dell'ultima. Negli altri giorni c'è lo sfondo `normale`.
  - **Due località nella stessa settimana:** nei giorni di gara lo sfondo della gara di oggi; nei giorni senza gara, quello della prossima gara degli atleti della tua squadra.
  - **Gare in notturna** (Alta Badia slalom, Campiglio, Flachau, Schladming): la sera della gara si usa la scena notturna (`altabadiaN` per Alta Badia).
  - **Vetro e barra:** i pannelli di vetro usano il colore `gl` e la barra delle schede il colore `bar` della scena.
  - **Mondiali:** scena speciale di Crans-Montana con i dettagli dorati, per tutte e due le settimane.
  - **Database:** la scena va collegata alla gara. Aggiungi alla tabella delle gare (o delle località) un campo `sfondo` con la chiave della scena, e compilalo con una migrazione partendo da `sfondi.json`. Se una gara nuova non ha la scena, usa `normale`.
- **H3 Bandiere.** Sostituisci in tutta l'app le bandiere con quelle di `assets/grafica/bandiere/` (30 nazioni; USA, Svizzera e Norvegia prima erano sbagliate). Sono tutte nello stesso riquadro 3:2, con `preserveAspectRatio="xMidYMid slice"`: nelle caselle si tagliano al centro, senza deformarsi.

### Scelta della squadra
- **A1 Scelta verticale con sciatori illustrati.** Vedi il prototipo A1.
  - La lista completa degli atleti resta sempre visibile.
  - In alto ci sono 6 caselle, 3 "DONNE" e 3 "UOMINI". In ognuna c'è lo sciatore in piedi su un piccolo paesaggio innevato, che si muove un po' (respiro leggero, sfasato tra le caselle). Prima della scelta gli uomini sono tutti blu e uguali, le donne tutte rosa e uguali.
  - Quando aggiungi un atleta, lo sciatore della prima casella libera del suo sesso fa un saltello (circa 0,6 s) e prende i colori della nazione. Nell'angolo compare un'etichetta con le iniziali. **Niente bandiere nelle caselle.**
  - Se togli l'atleta, torna lo sciatore blu o rosa.
  - Elimina il cancelletto grande della prima versione.
- **A2 Scheda atleta** (pannello S4).
  - Dati: età e data di nascita, nazione, altezza, marca di sci, debutto in Coppa del Mondo, vittorie, podi, miglior risultato in carriera, coppe di cristallo e medaglie, prezzo, punti FantaValanga e risultati della stagione gara per gara.
  - Fonti pubbliche (biografia e risultati FIS, Wikidata) caricate con un import nel database. Se un dato manca, la sua casella non si mostra.
- **A3 Listino più veloce.**
  - Interruttore Uomini/Donne.
  - Filtri: Slalom, Gigante, SuperG, Discesa, Italiani, Fino a 10, In forma.
  - Ordinamento: popolarità, prezzo, punti, forma, punti per credito.
  - Ricerca che perdona gli errori ("odermat" trova Odermatt).
  - Chi non si può prendere resta visibile ma attenuato, con il motivo ("Ti mancano 4 crediti").
- **A4 Budget col gatto delle nevi, senza numeri.** Vedi il prototipo A4 e la funzione `cat`.
  - La barra è una pista: il gatto avanza in proporzione ai crediti spesi.
  - Dietro di sé lascia la neve battuta a righe, solo dove è passato, larga quanto la sua fresa. Davanti la neve resta fresca.
  - Se sfori, la pista battuta diventa rossa, la barra trema e la scritta diventa "Hai sforato il budget".
- **A5 "Fammi una squadra".**
  - Le 6 caselle girano come i rulli di una slot e si fermano una dopo l'altra.
  - Tre stili: Equilibrata, Tutta Italia, Azzardo. La squadra proposta deve rispettare budget e regole.
  - Squadre già pronte da copiare (es. "La squadra di Luca"), gestite dall'admin.
- **A6 Confronto tra due atleti:** affiancati riga per riga (prezzo, punti, forma, gare rimaste, punti per credito), il migliore evidenziato, e "Prendi" sotto ciascuno.
- **A7 + D6 Presentazione della squadra al tramonto, al salvataggio.** Vedi il prototipo A7.
  - La scena è un tramonto rosa in montagna, con sei cancelletti di partenza.
  - I 6 sciatori entrano uno alla volta, già in posizione di partenza, ognuno con i colori della sua nazione. Il capitano entra per ultimo, con la "C" sul petto.
  - Il nome della squadra si scrive lettera per lettera (carattere di sistema, grassetto) e cadono coriandoli di neve.
  - In fondo ci sono "Condividi" e "Fatto". "Condividi" genera l'immagine della squadra (verticale per le storie, quadrata per WhatsApp, con foto della squadra, logo e link) e apre il menu di condivisione del telefono.
  - Dura al massimo circa 4 s e si salta con un tocco.
- **A8 Foto della squadra** (al posto degli stemmi, che sono annullati). Vedi il prototipo A8.
  - Dopo aver fatto la squadra si può aggiungere una foto (galleria o fotocamera), con un ritaglio quadrato.
  - La foto compare nella testata della squadra, nelle righe delle classifiche e nell'immagine da condividere.
  - Senza foto resta un cerchio colorato con le iniziali della squadra.
  - **Database e archiviazione:**
    - campo `foto_url` sulla squadra;
    - bucket di Supabase Storage `foto-squadre`, con regole che permettono di caricare e cancellare solo al proprietario della squadra, in lettura pubblica;
    - la foto va ridimensionata a 512×512 prima del caricamento, con un limite di 2 MB.
  - Si può cambiare o togliere dal Profilo/Squadra.
  - Se serve un controllo dei contenuti, scrivilo tra le domande aperte.

### Squadra, punti, classifiche
- **B2 Conto alla rovescia del blocco.**
  - Un anello che si svuota, con giorni, ore e minuti al centro e la scritta "Si chiude sab alle 9:30 · prima gara: …".
  - Colore normale oltre le 24 ore, arancione sotto le 24, rosso nell'ultima ora.
  - Al blocco un lucchetto si chiude.
  - Una barra avvisa "Hai modifiche non salvate".
- **B5 Punti spiegati con etichette colorate:** posizione, Capitano ×2, bonus della giuria, malus. Toccando un'etichetta si vedono la spiegazione e il link al risultato o al post. La gara porta l'etichetta "Provvisorio" per 48 ore.
- **D1 Classifiche animate.**
  - Interruttore Generale / Giornata / Mese / Mondiali.
  - Podio dei primi tre che sale all'apertura.
  - Frecce verdi e rosse con la variazione; le righe scivolano al nuovo posto.
  - La tua riga è evidenziata e fissata in basso; corona al re della giornata e del mese.
  - Ogni riga ha la foto della squadra (A8).
- **D4 Inviti.**
  - Il link di invito mostra un'anteprima (Open Graph) con nome della lega e "N squadre · si parte dai Mondiali".
  - Nella lega c'è un codice QR.
  - Chi si registra dal link entra in automatico nella lega.

### Primo accesso e regole
- **E1 Benvenuto in 4 schermate animate.** Vedi il prototipo E1.
  1. "Scegli 6 sciatori: 3 uomini e 3 donne": tre uomini blu e tre donne rosa, tutti uguali, che si muovono un po'.
  2. "Hai 100 crediti": il gatto delle nevi percorre la barra da 0 a 100 crediti, battendo la pista dietro di sé.
  3. "Il capitano vale doppio": uno sciatore con la "C" sul petto.
  4. "E ci sono bonus pazzi": lo sciatore scende, incrocia gli sci, perde l'equilibrio, cade e, rotolando, diventa una palla di neve, come una valanga (funzione `bonusFrame`).
     - Deve essere **molto fluido**: un'unica animazione continua di circa 3 s, con le pose interpolate.
     - **Niente salto e niente stelline.**

  "Salta" è sempre visibile; alla fine si va dritti alla scelta della squadra. Si può rivedere dal Profilo.
- **E2 Accesso con Google** (Supabase Auth), sopra il link via email che resta. **Niente Apple per ora**: arriva con l'app iPhone. Dimmi cosa serve configurare su Google Cloud e Supabase.
- **E3 Regolamento interattivo:** domande e risposte con ricerca, più il simulatore "Prova i punti". Scegli atleta, risultato, bonus e capitano e vedi il calcolo passo per passo, con lo stesso modulo dei punteggi dell'app.
- **E4 Schermate vuote illustrate.** Vedi il prototipo E4.
  - **Nessuna lega:**
    - animazione: una seggiovia a sei posti che dondola, con **un solo sciatore** seduto che si guarda intorno, e cinque posti vuoti. Tutta l'attenzione è su di lui: niente addetto, niente fumetto;
    - titolo: **provvisorio** «Da solo in seggiovia?». Luca sceglie tra questo, «Ci sono ancora 5 posti liberi» e «In quota si sale in compagnia»: mettilo tra le domande aperte;
    - testo: "Crea la tua lega e porta in quota anche i tuoi amici.";
    - pulsante: "Crea una lega".
  - **Nessun punto ancora:**
    - animazione: il gatto delle nevi rosso attraversa la pista. Davanti la neve è fresca, dietro resta battuta a righe solo dove è passato. Quando esce, la pista resta battuta per qualche secondo e poi si ricomincia;
    - titolo: "La neve è ancora fresca";
    - testo: "Le prime tracce arriveranno con i punti della prima gara."
- **E5 "Aggiungi alla schermata Home".**
  - Dopo il primo salvataggio, solo su iPhone con Safari e solo a chi non l'ha già fatto, sale un pannello con 3 passaggi animati.
  - Serve il web app manifest con icona e schermata d'avvio: è il requisito per le notifiche su iPhone. Per ora usa le icone attuali (vedi "Logo e icona").

### Logo e icona (in attesa della scelta di Luca)
- Il logo è in via di scelta: una palla di neve da cui spuntano sci, bastoncini e la testa dello sciatore col casco. Finché Luca non lo sceglie, **non toccare le icone**.
- Quando arriva, Luca manda i file e tu li sostituisci, senza bisogno del dominio. I file sono:
  - `assets/icon.png` 1024×1024;
  - `assets/adaptive-icon.png` (Android, primo piano su fondo trasparente, con il colore di fondo in `app.json`);
  - `assets/favicon.png`;
  - `assets/splash.png`;
  - le icone del manifest web 192 e 512 (anche "maskable").

  Aggiorna i riferimenti in `app.json`/`app.config` e rifai il deploy.

## Ondata 2 – prima dei Mondiali se c'è tempo, altrimenti subito dopo
- **B4 "La tua giornata" a storie**, a fine giornata: totale e posizione, il tuo eroe, il flop (tono ironico), il bonus della giuria più pazzo, le posizioni nelle leghe e "Condividi".
- **B7 Scheda Gare.**
  - Carte delle giornate in fila orizzontale, **tutte dello stesso colore**, con la **bandierina** della nazione (bandiere nuove) e, sullo sfondo, la miniatura della scena del weekend.
  - Le gare con l'orario italiano.
  - Prima della gara la lista di partenza con i tuoi atleti, dopo la classifica con i loro punti.
  - Per ogni gara un campo **"Dove vederla"** compilato dall'admin (Rai 2, Rai Sport, Eurosport…) e un pulsante che apre la pagina della diretta di quel canale su RaiPlay. È solo un link: nessun video dentro l'app.
- **C1 Modalità gara "Oggi".**
  - In cima alla Squadra, nei giorni di gara: gara, orari delle manche, i tuoi atleti con il pettorale preso dalla lista di partenza e una partenza **stimata** ("tocca a lei tra circa 12 minuti", circa 1 minuto a pettorale, sempre con "circa").
  - **Non usare il live timing FIS**: non abbiamo il permesso.
  - Notifica facoltativa "Tra circa 5 minuti scende X": interruttore separato, **spento di default**, non conta nel limite delle notifiche.
- **C2 Punti quasi in diretta.**
  - Nelle fasce di gara l'import gira ogni 5 minuti; valuta il pianificatore di Supabase per non consumare i minuti di GitHub Actions.
  - Il totale sale con le cifre che ruotano, avviso "X vince! +100, capitano ×2 = +200", coriandoli di neve se il capitano vince o un tuo atleta va sul podio.
- **F1 Notifiche push** (web push con OneSignal o simile; su iPhone da iOS 16.4, se l'app è sulla schermata Home).
  - **Massimo 2 al giorno**, interruttore per ogni tipo.
  - Niente dalle 23 alle 8, tranne il promemoria del blocco.
  - Il permesso si chiede dopo il salvataggio della squadra, mai all'apertura.
- **F5 Calendario a cui iscriversi** (.ics): blocchi con promemoria un'ora prima e gare in ora italiana; si aggiorna se cambiano gli orari.
- **F6 Animazione d'avvio** di meno di un secondo, con il logo. Si fa quando il logo è scelto: intanto usa la palla di neve di S7.

## Con l'app iPhone nativa (non ora, solo da segnare in STATO.md)
F2 Live Activity e Dynamic Island, F3 widget, F4 vibrazioni, icona d'oro per il Re del mese (parte di F6), accesso con Apple (parte di E2).

## Non fare
- **Scartate:** B1 squadra sulla pista, B3 capitano con un gesto, C3 momenti della giuria, C4 per chi tifare, D2 chat di lega, D3 rivale, D5 profilo squadra, G1 pronostico podio, G2 poteri speciali, G3 testa a testa, G4 quiz.
- **Annullate:** tutto il pixel art (sprite, Press Start 2P, `assets/pixel/`), gli stemmi e il loro editor (sostituiti dalla foto della squadra, A8).
- **Rimandate:** B6 bacheca dei trofei.
- **Da confermare, non implementare:** G5 "Mondiali gara per gara". Ogni gara dei Mondiali sarebbe una mini-giornata, con blocco 30 minuti prima e cambi illimitati tra una gara e l'altra. Luca decide entro dicembre: scrivilo tra le domande aperte di STATO.md.

## Domande aperte da segnare in STATO.md
- Titolo della schermata E4 "Nessuna lega" (tre opzioni sopra).
- Logo e icona dell'app.
- G5 Mondiali gara per gara (entro dicembre).
- Nome della moneta ("crediti" o altro).

---

## Se non l'hai già fatto: calendario e atleti (messaggio del 5/11)
- **Calendario verificato** (fonti: Snowbrains 18/10 aggiornato al 30/10, sito ufficiale della Val di Fassa, alpineskiworldcup.com aggiornato al 30/10):
  - F SL martedì 22/12/2026 a Courchevel (FRA).
  - F DH sabato 9/1/2027 e F SG domenica 10/1/2027 in Val di Fassa (ITA), pista La VolatA a Passo San Pellegrino, partenza 11:30 per entrambe. È in Italia, quindi vale l'Azzurro di casa.
  - Finali di Sun Valley dal 20 al 25/3/2027: velocità il 20–21/3, gare tecniche il 23–25/3. Le date per uomini e donne arriveranno dalla FIS.

  Aggiorna calendar.csv, il seed e il database (con DB fix, come per Kvitfjell) e togli le domande aperte relative da STATO.md.
- **Atleti in dubbio:**
  - Straßer è in attività: è convocato per Sölden 2026.
  - Bailet è in attività: a maggio 2026 programmava la stagione 2026/27.
  - Vickhoff Lie ha avuto una doppia operazione alla cartilagine del ginocchio (luglio 2026) e il rientro è incerto: resta in listino come infortunata.
  - Michael Matt e Nils Alphand: nessuna notizia di ritiro, restano.

  Aggiorna la domanda aperta su questi atleti in STATO.md.
- **Fase 7** applicata al database il 5/11 (DB migrate #4, test passati): aggiorna STATO.md.
