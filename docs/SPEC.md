# FantaValanga – Specifica MVP (v1.1, 24/10/2026)

## 1. Obiettivo
Fantasy game gratuito sulla Coppa del Mondo di sci alpino 2026/27. Ogni utente compra 6 atleti reali con un budget virtuale e guadagna punti in base ai loro risultati, più bonus e malus ironici. Si gioca in leghe private tra amici e nella classifica generale.
Primo traguardo: versione web funzionante entro gennaio 2027, per una lega pilota di 30-50 amici sui Mondiali di Crans-Montana (febbraio 2027). App iOS/Android per la stagione 2027/28.
Nessun premio in denaro e nessun pagamento in questa versione.

## 2. Stack
- App: React Native + Expo (TypeScript, Expo Router). Un solo codice per web, Android, iOS.
- Backend: Supabase (Postgres, Auth con email/magic link, Row Level Security, edge functions o funzioni SQL per il calcolo punti).
- Pannello admin: sezione protetta della stessa app (ruolo `admin`), usata da Luca per caricare risultati e bonus.
- Hosting web: Expo (EAS Hosting) o equivalente gratuito.

## 3. Regolamento (fonte di verità)

### 3.1 Squadra
- 6 atleti: esattamente 3 uomini e 3 donne.
- Budget 100 crediti, non superabile (non serve spenderlo tutto). Eccezione decisa da Luca il 23/11/2026: l'admin può dare a una squadra dei fiocchi extra (0–100), che alzano il suo budget per tutta la stagione, dalla modifica successiva della squadra.
- Punti bonus dell'admin (Luca, 23/11/2026): punti (anche negativi) dati direttamente a una squadra con un motivo; contano nel blocco di gare in cui sono dati (l'ultimo giocato, o il primo se la stagione non è partita), quindi in classifica generale, del mese e nelle leghe (dal loro blocco di partenza), non nella classifica della singola gara. La squadra li vede in «I miei punti».
- Una squadra per account. Ci si può iscrivere in qualsiasi momento, anche a stagione iniziata (vedi 3.7).

### 3.2 Prezzi
- Prezzo = 5 + (punti classifica generale CdM 2025/26 ÷ 55), arrotondato all'intero, minimo 5, massimo 35.
- Senza punti l'anno prima: 5 crediti.
- Rientro da infortunio: se nella stagione precedente l'atleta ha disputato meno della metà delle gare nelle sue discipline per infortunio, si usa la media dei punti delle ultime due stagioni (es. Brignone: 1.594 e 101 → 20 crediti).
- Prezzi fissi per tutta la stagione; vendendo un atleta torna il prezzo d'acquisto.

Listino automatico (deciso da Luca il 24/10/2026):
- Listino di partenza: tutti gli atleti con punti CdM 2025/26, più tre eccezioni scelte da Luca perché protagonisti che rendono più divertente la scelta iniziale: Brignone, Vonn e Hirscher (solo loro). Il loro prezzo segue la regola dei rientri (media delle ultime due stagioni): Brignone 20, Vonn 13, Hirscher 5.
- Nel listino gli atleti sono sempre ordinati per prezzo, dal più caro (deciso da Luca il 16/11/2026: niente scelta dell'ordinamento); a parità di prezzo prima il più popolare, misurato con le visite alle pagine Wikipedia (en, de, it, fr) negli ultimi 60 giorni (`npm run seed:popularity`).
- Durante la stagione il listino si aggiorna da solo leggendo le liste di partenza ufficiali FIS di ogni gara: chi compare e non è in listino viene aggiunto in automatico (esordienti, wild card, rientri da infortunio o dal ritiro, es. Brignone, Vonn, Hirscher). Nessun intervento manuale richiesto.
- Prezzo di chi viene aggiunto: formula sui punti della migliore delle ultime tre stagioni (deciso da Luca il 16/11/2026, prima era la media delle ultime due), sempre con minimo 5 e massimo 35: un campione che rientra dopo stagioni di infortunio non costa il minimo. Un esordiente costa 5. L'admin può sempre correggere il prezzo a mano (Pannello admin › Atleti).
- Il prezzo resta fisso dal momento dell'aggiunta. L'admin può correggerlo solo fino alla prima gara di quell'atleta.
- Un atleta aggiunto si può comprare dalla prima giornata non ancora bloccata.

### 3.3 Punteggio base (scala Coppa del Mondo)
| Pos | Punti | Pos | Punti | Pos | Punti |
|---|---|---|---|---|---|
| 1 | 100 | 11 | 24 | 21 | 10 |
| 2 | 80 | 12 | 22 | 22 | 9 |
| 3 | 60 | 13 | 20 | 23 | 8 |
| 4 | 50 | 14 | 18 | 24 | 7 |
| 5 | 45 | 15 | 16 | 25 | 6 |
| 6 | 40 | 16 | 15 | 26 | 5 |
| 7 | 36 | 17 | 14 | 27 | 4 |
| 8 | 32 | 18 | 13 | 28 | 3 |
| 9 | 29 | 19 | 12 | 29 | 2 |
| 10 | 26 | 20 | 11 | 30 | 1 |
- Ex aequo: entrambi prendono i punti della posizione.
- Finali di stagione: punti solo ai primi 15.
- Gare individuali dei Mondiali: valgono con la stessa scala.

### 3.4 Capitano
- A ogni giornata: capitano (tutti i suoi punti ×2, compresi bonus e malus). Se il capitano non parte in nessuna gara della giornata, quella giornata nessun ×2.
- Niente vicecapitano (deciso da Luca il 06/11/2026; prima il vice prendeva il ×2 se il capitano non partiva).
- Il capitano si cambia gratis a ogni giornata; se non scelto resta quello della giornata precedente (uno per giornata: deciso da Luca il 16/11/2026).

### 3.5 Bonus e malus
Automatici (dai risultati ufficiali):
| Codice | Evento | Punti |
|---|---|---|
| SURPRISE_WIN | Vince con pettorale ≥ 31 | +30 |
| SURPRISE_PODIUM | 2° o 3° con pettorale ≥ 31 | +15 |
| DOUBLE | Vince due gare nella stessa giornata | +15 |
| DOMINATOR | Vince con più di 1,00 s sul secondo | +10 |
| BEST_RUN2 | Miglior tempo di seconda manche (SL, GS) | +10 |
| COMEBACK | Guadagna almeno 10 posizioni nella seconda manche | +10 |
| HOME_HERO | Italiano sul podio in una gara in Italia | +10 |
| FIRST_POINTS | Primi punti in carriera in CdM (entra nei 30) | +10 |
| PHOTO_FINISH | 2° a 0,05 s o meno dal vincitore | +5 |
| DSQ | Squalifica | −15 |
| DNF | Non arriva (inforca, salta porta, cade) | −10 |
| DNQ_RUN2 | Non si qualifica per la seconda manche | −5 |

Della giuria (assegnati dall'admin quando vuole, facoltativi (30/11/2026; prima: entro 48 ore), che guarda le gare in TV o i post Instagram; link al video/immagine o nota facoltativi, deciso da Luca il 04/11/2026). L'elenco qui sotto è quello di partenza: l'admin può cambiare punti e nomi, aggiungere o disattivare bonus durante la stagione (per tenerli divertenti). Il cambio vale per i bonus assegnati da quel momento; quelli già assegnati mantengono i loro punti. Obiettivo (fase 6): proposta automatica dalle foto dell'account Instagram FIS, con l'admin che può sempre aggiungere o togliere bonus a mano.
| Codice | Evento | Punti |
|---|---|---|
| SHOEY | Beve lo spumante dallo scarpone sul podio | +15 |
| SAMBA | Balletto al traguardo o sul podio | +10 |
| ITALIAN_INTERVIEW | Atleta straniero fa l'intervista in italiano | +10 |
| NO_POLE | Arriva senza un bastoncino ed entra a punti | +10 |
| SNOW_ANGEL | Si sdraia nella neve al traguardo | +5 |
| PODIUM_JUMP | Sale sul podio con un salto | +5 |
| SKIS_UP | Alza gli sci sopra la testa al traguardo | +5 |
| FAN_GIFT | Lancia occhiali, guanti o pettorale al pubblico | +5 |
| SPECIAL_HELMET | Casco con scritta/grafica dedicata | +5 |

Regole:
- SURPRISE_WIN e SURPRISE_PODIUM non si sommano: vale il più alto.
- DNF per infortunio: 0 punti invece di −10 (flag impostato dall'admin).
- DNS: 0 punti, nessun malus.
- Bonus giuria: massimo 15 punti per atleta per gara, solo se l'atleta arriva al traguardo.
- Dediche, lutti e momenti di commozione non danno mai punti.
- Niente punti «provvisori» (Luca, 30/11/2026): i punti si vedono appena arrivano i risultati; i bonus della giuria li assegna l'admin quando vuole, anche giorni dopo o per niente, e compaiono nel dettaglio quando assegnati.

Chiarimenti confermati da Luca (24/10/2026):
- DOUBLE: +15 una sola volta a giornata, anche con 3 o più vittorie (dal 16/11/2026 la giornata è un blocco di gare in giorni di fila, non più la settimana).
- COMEBACK: si confronta la posizione dopo la 1ª manche con la posizione finale.
- Chi non si qualifica per la 2ª manche (DNQ_RUN2) non è "arrivato al traguardo": niente bonus giuria.
- Finali: oltre il 15° posto 0 punti base, ma i bonus automatici valgono; FIRST_POINTS solo se l'atleta prende punti base.
- Tetto giuria di 15 punti: i bonus si contano nell'ordine di assegnazione fino a 15 (es. SAMBA 10 + SKIS_UP 5 + FAN_GIFT 5 = 15).

### 3.6 Mercato e scadenze
- Giornata (deciso da Luca il 16/11/2026; prima era la settimana lunedì–domenica): un blocco di gare in giorni di fila; basta un giorno senza gare e comincia un'altra giornata. Esempi 2026/27: sabato–domenica = una giornata; Kronplatz martedì 19/1 da sola = una giornata; 18–23 dicembre (6 giorni di fila) = una sola giornata. Stagione 2026/27: 23 giornate (Sölden, Levi e Gurgl uguali a prima).
- Formazione e capitano si bloccano 1 ora prima della prima gara della giornata e si sbloccano dopo l'ultima (deciso da Luca il 06/11/2026; prima 30 minuti).
- 1 cambio gratuito a giornata, che non si accumula: se non si usa, si perde. Niente cambi extra a pagamento e niente jolly (deciso da Luca il 06/11/2026; prima: accumulabile fino a 2, jolly una volta a stagione). Quindi, dalla seconda giornata della propria squadra, al massimo 1 cambio a giornata.
- Prima della propria prima giornata (anche per chi entra a stagione iniziata): cambi illimitati.
- Un cambio è valido solo se la squadra resta entro 100 crediti e con 3 uomini + 3 donne.
- Il cambio è definitivo (deciso da Luca il 24/11/2026): nell'app si conferma con «Conferma il cambio» e un avviso «Sei sicuro?»; una volta salvato non si può annullare né rifare fino alla giornata successiva (il server rifiuta con `transfer_final`). Il capitano si può ancora cambiare fino al blocco. Prima della propria prima giornata restano i cambi illimitati, salvati da soli.

Dettagli confermati da Luca (25/10/2026):
- Orario di blocco: 1 ora prima della prima gara della giornata; se l'orario di partenza non è ancora noto si stima una partenza alle 10:00 italiane (blocco alle 9:00), poi sostituita dall'orario FIS.
- Sblocco: a mezzanotte (ora italiana) dopo il giorno dell'ultima gara della giornata.
- Cambi: si contano gli atleti presenti nella nuova formazione che non c'erano nella giornata precedente. Dal 24/11/2026 (Luca) il cambio salvato è definitivo: non si torna più indietro (prima: se uno tornava indietro sulle proprie scelte prima del blocco, il cambio non contava).
- La prima giornata di una squadra è quella del suo primo salvataggio; una squadra che non ha ancora giocato può modificare la formazione anche mentre è in corso una giornata.
- Se il capitano non viene cambiato, vale quello della giornata precedente.

### 3.7 Entrare a stagione iniziata
Principio: meno limitazioni possibili. Ci si iscrive in qualsiasi momento, senza penalità.
- La squadra parte dalla prima giornata non ancora bloccata. Dal 17/12/2026 (Luca, lancio del weekend di Val Gardena): se una giornata è già bloccata ma ha ancora gare davanti, una squadra che non ha mai giocato entra subito in quella giornata; la sua formazione si blocca 1 ora prima della gara successiva e per lei contano solo le gare che partono dopo quel blocco (le gare già disputate valgono 0). Fino a quel blocco ha cambi illimitati; dalla giornata dopo, regole normali. La sua formazione resta nascosta agli altri fino al suo blocco.
- Listino, prezzi e budget uguali per tutti, fissati a inizio stagione.
- Fino al blocco della sua prima giornata la squadra ha cambi illimitati; poi regole normali (1 cambio a giornata).
- Classifica generale: contano i punti fatti (chi entra tardi parte indietro).
- Classifica di giornata e classifica del mese: tutti alla pari.
- Leghe private: chi crea la lega sceglie la giornata di partenza (default: la giornata corrente); la classifica della lega somma solo i punti da quella giornata. Si può entrare in una lega in qualsiasi momento.

### 3.8 Leghe e classifiche
- Classifica generale (tutte le squadre), classifica di ogni singola gara (dal 16/11/2026, al posto di quella di giornata: «Gara 1, Gara 2…» come la FIS, con dietro lo sfondo della località della gara scelta; niente «Re della giornata»; il bonus DOUBLE resta nel totale della giornata e non nella singola gara), classifica del mese (badge "Re del mese"), speciale Mondiali (solo gare dei Mondiali).
- Leghe private con codice invito, fino a 10 leghe per squadra. Chi crea la lega ne è l'admin (rinomina, rimuove squadre, chiude, sceglie la giornata di partenza).
- Spareggi: più giornate vinte → più punti nell'ultima giornata disputata → squadra creata prima.
- Super Lega (deciso da Luca il 05/11/2026): classifica delle leghe con almeno 3 squadre; ogni lega vale la media dei punti delle sue squadre dalla giornata di partenza della lega (gli stessi punti della sua classifica). A pari media: più squadre, poi la lega creata prima. Sono pubblici solo nome della lega, numero di squadre e media.
- Classifica ufficiale della Coppa del Mondo (Luca, 23/11/2026, al posto della «Classifica atleti»): donne e uomini, generale e le 4 specialità, copiata dalla FIS a ogni import e confrontata con i punti di Coppa dei nostri risultati (le differenze finiscono nel registro dell'import).
- Decisi da Luca (04/11/2026): nella classifica del mese una giornata conta nel mese del suo ultimo giorno di gara (es. 30/11–6/12 → dicembre); nelle classifiche si vede solo il nome della squadra. Giornate vinte: quelle in cui la squadra ha fatto più punti tra le squadre di quella classifica (a pari merito, contano per tutte). Speciale Mondiali: le giornate fatte solo di gare dei Mondiali.

### 3.9 Gare valide e casi particolari
- Valgono le gare individuali di Coppa del Mondo (SL, GS, SG, DH) maschili e femminili e le gare individuali dei Mondiali. Escluse: gare a squadre, combinate a squadre, paralleli.
- Gara annullata: nessun punto. Gara recuperata: conta nella giornata in cui si disputa (quella che contiene il suo nuovo giorno o lo tocca; altrimenti la prossima non ancora bloccata). Gara interrotta: vale se la FIS pubblica una classifica ufficiale.
- Atleta infortunato per la stagione: resta in squadra finché non viene cambiato, senza malus.

### 3.10 Caso di test obbligatorio (dalla SPEC del regolamento)
Squadra da 100 crediti: Odermatt (35, capitano), Franzoni (17), outsider (6), Goggia (23), Della Mea (11), Zenere (8).
| Atleta | Settimana | Calcolo | Punti |
|---|---|---|---|
| Odermatt (C) | Discesa 2° a 0,30; superG 1° con 1,10 di vantaggio | (80 + 100 + 10 DOMINATOR) × 2 | 380 |
| Franzoni | Vince la discesa di Bormio (Italia); esce nel superG | 100 + 10 HOME_HERO − 10 DNF | 100 |
| Outsider | Discesa 18°; superG 25° | 13 + 6 | 19 |
| Goggia | Gigante 12° | 22 | 22 |
| Della Mea | Gigante fuori dalla 2a manche; slalom 8° risalendo dal 22° | −5 + 32 + 10 COMEBACK | 37 |
| Zenere | Gigante 6° | 40 | 40 |
| Totale | | | 598 |

### 3.11 Immagine degli atleti
- Al posto delle iniziali, un pallino con la bandiera della nazione dell'atleta (deciso da Luca il 06/11/2026). Bandiere da flag-icons (licenza MIT), per codice nazione FIS; le iniziali restano solo per nazioni senza bandiera.
- Niente avatar generati con IA: nessun servizio gratuito lo permette per uso commerciale con persone reali, e Luca non vuole servizi a pagamento (06/11/2026).

#### Foto da Wikimedia Commons (pronte, in pausa per decisione di Luca del 06/11/2026: questione del consenso delle persone ritratte)
- Solo da Wikimedia Commons, con licenza libera: per ogni atleta si cerca su Wikidata l'elemento con il suo codice FIS (proprietà P2772, che è l'ID atleta del sito FIS, es. Odermatt 190231) e la sua immagine (P18). Niente foto dal sito o dall'app FIS né da altre fonti.
- Si salva una miniatura quadrata 256×256 (ritagliata) su Supabase Storage, con autore, licenza, link alla licenza e link alla pagina del file su Commons. I crediti si mostrano nella scheda dell'atleta ("Foto: autore · licenza · Wikimedia Commons (ritagliata)").
- La foto sostituisce le iniziali; chi non ha foto mantiene le iniziali.
- Aggiornamento automatico settimanale. Gli atleti senza ID FIS (non ancora comparsi in una lista di partenza) ricevono la foto dopo la loro prima gara.
- Admin: togliere la foto (restano le iniziali e l'aggiornamento non la rimette), sostituirla con un altro file di Commons, tornare alla foto automatica.

## 4. Dati (Supabase, bozza)
- `athletes`: id, fis_code, first_name, last_name, gender (M/F), nation (ISO 3), price, prev_season_points, price_note, active; foto: photo_path, photo_file, photo_author, photo_license, photo_license_url, photo_page_url, photo_mode (auto/manual/none).
- `rounds` (giornate): id, season, number, start_date (lunedì), end_date, lock_at, status.
- `races`: id, round_id, date, start_time, location, country, discipline (SL/GS/SG/DH), gender, is_world_champs, is_finals, status (scheduled/completed/cancelled).
- `race_results`: race_id, athlete_id, bib, rank, status (OK/DNF/DNS/DSQ/DNQ_RUN2), run1_rank, run2_rank, gap_to_winner_ms, injury_dnf, career_first_points.
- `jury_bonuses`: race_id, athlete_id, code, points, evidence_url, created_by.
- `athlete_race_scores` (calcolata): race_id, athlete_id, base, bonus, malus, total, breakdown (json).
- `profiles`: user_id, display_name, role (user/admin).
- `teams`: id, user_id, name, season, first_round_id, free_transfers, joker_used, created_at.
- `team_members`: team_id, athlete_id, purchase_price, from_round, to_round.
- `team_rounds`: team_id, round_id, captain_id, vice_id, transfers_used, penalty, points.
- `leagues`: id, name, invite_code, owner_team_id, start_round_id; `league_members`: league_id, team_id.
- RLS: ogni utente modifica solo la propria squadra; solo gli admin scrivono atleti, gare, risultati e bonus; le classifiche sono leggibili da tutti.

## 5. Schermate MVP
Prova del 23/11/2026 (Luca): l'app non nomina più le «giornate». Le gare in giorni di fila formano un **blocco** che decide quando si blocca la squadra e quando si fa il cambio (regola invariata, SPEC §3.6), ma il blocco si spiega solo nel regolamento; nell'app si parla di gare, raggruppate per località nella scheda Gare, filtrabile per disciplina. Sciatori grigi nelle caselle vuote.

Organizzazione delle schede aggiornata da Luca il 21/11/2026: **Leghe** mostra solo le tue leghe (senza nessuna: la seggiovia); **Classifiche** è divisa in tre: Le mie leghe (classifica di ogni tua lega), Super Lega, Generale (totale, gara, mese, Mondiali); **Gare** è un carosello di singole gare (non di giornate), toccandone una lo sfondo diventa la località di quella gara; **Squadra** ha il titolo grande come le altre schede, «Fammi una squadra» sotto i filtri con lo stesso stile della ricerca (si apre con Equilibrata / Tutta Italia / Azzardo dentro lo stesso riquadro) e gli atleti scelti restano in cima all'elenco.

Struttura dell'app (decisa da Luca il 05/11/2026, sul modello dell'app del FantaSanremo; grafica, testi e regole restano di FantaValanga): 5 schede in basso, Squadra · Leghe · Super Lega · Gare · Regolamento; in alto a sinistra 🏆 apre le Classifiche, a destra ☰ apre il menu (profilo, classifiche, i miei punti, classifica atleti, quotazioni, calendario, regolamento, pannello admin, esci).
1. Accesso (email + magic link) e scelta nome squadra. Nomi unici nella stagione (deciso da Luca il 21/11/2026): maiuscole e spazi non contano («valanga rosa» = «Valanga Rosa» = «ValangaRosa»); se il nome è già preso l'app lo dice mentre si scrive («Nome già preso») e propone nomi liberi da toccare («Valanga Rosa 2», «Valanga Rosa 3», …).
2. Regolamento in breve (onboarding).
3. Crea squadra: listino con filtri (uomini/donne, disciplina, prezzo, nazione), barra del budget, controllo 3+3.
4. La mia squadra: atleti, capitano, cambi disponibili (niente riquadro con giornata, orario di blocco e conto alla rovescia: deciso da Luca il 06/11/2026, sono nel regolamento e nella scheda Gare).
5. Calendario e risultati: gare della settimana, dettaglio gara con punti per atleta e bonus.
6. Classifiche: generale, di ogni gara e del mese.
7. Leghe: crea (con giornata di partenza), entra con codice in qualsiasi momento, classifica della lega, condivisione del codice (WhatsApp).
8. Admin: tutto deve funzionare senza interventi manuali. Risultati e nuovi atleti arrivano in automatico dai dati ufficiali FIS (liste di partenza e classifiche), con il caricamento da tabella/CSV come riserva. L'admin può comunque: segnare DNF per infortunio, aggiungere/togliere bonus giuria, modificare il catalogo dei bonus giuria, correggere atleti/prezzi/calendario, ricalcolare i punti.

## 5b. Esperienza e grafica (decisioni di Luca del 16/11/2026, sostituiscono quelle del 7/11 e dell'11/11)
Testo completo di Luca: `docs/riferimenti/modifiche-2026-11-16.md`. Le regole di gioco non cambiano (6/11: solo capitano ×2, 1 cambio a settimana non accumulabile, niente jolly, blocco 1 ora prima). Lega di prova dal 1/2/2027 (Mondiali di Crans-Montana): Ondata 1 online entro metà gennaio.

**Moneta:** i crediti si chiamano «fiocchi» (un fiocco), scelta di Luca del 16/11.

**Pixel art annullato (16/11).** Via `assets/pixel/`, il carattere Press Start 2P, `image-rendering: pixelated` e gli sprite PNG. Annullati anche gli stemmi e il loro editor (al loro posto la foto della squadra, A8).

**Stile illustrato (tutta l'app).** Disegni vettoriali SVG nel "linguaggio del gatto delle nevi": forme un po' squadrate, colori pastello, ogni pezzo un solido a tre toni (davanti pieno, sopra più chiaro, lato più scuro), prospettiva obliqua `pr(x,h,z) = [x + z*0.3, -h - z*0.85]`. Asset in `assets/grafica/` (prototipi funzionanti in `assets/grafica/riferimenti/stile-illustrato.html`, il cui JavaScript è la fonte di verità dei disegni). I disegni si generano da codice (`src/grafica/`), non da file fermi.
- **Sciatore "Bicolore"** (PV.U8): giaccone a fasce con fondo più scuro e riga bianca, pantaloni dello stesso colore (tono scuro), berretto chiaro con risvolto panna e pompon, maschera con lente azzurra, scarponi scuri, bastoncini; sci gialli con colori neutri, scuri con una nazione; donne con coda di cavallo castana. Senza atleta: uomini blu pastello (#5B8FE8/#3F6FC4), donne rosa pastello (#F284B6/#D45F96). Con l'atleta: i colori della nazione (`SUIT`, `SUIT_X`). Capitano: "C" su un'etichetta gialla sul petto.
- **Animazioni** morbide, senza scatti; con "Riduci movimento" la scena ferma nella posa finale.
- **Logo:** proposta 1 "Classica rifatta" (palla di neve con sci, bastoncini e testa col casco; scelta di Luca il 16/11). Icone dell'app, favicon, icone del manifest e schermata d'avvio generate da quel disegno.

### Ondata 1 (prima della lega di prova)
- **S1–S8** come prima: base grafica iOS (carattere di sistema, scala 34/22/17/15/13/12, fondo #F2F2F7 con schede bianche, griglia da 8, margini 16, angoli 16–20; blu notte #0E2240 e ghiaccio #8FD3F4; rosso solo per errori e malus, verde solo per i punti guadagnati), titoli grandi, barra delle schede a capsula di vetro (Squadra, Leghe, Classifiche, Gare, Profilo; nei weekend di gara prende la tinta `bar` dello sfondo), pannelli dal basso, animazioni a molla, modalità scura automatica o scelta nel Profilo, accessibilità. **S7:** salvataggio ottimistico; caricamenti con la palla di neve che rotola e cresce lungo il pendio (definitiva), niente sagome grigie.
- **H1 Schermata Squadra "Il numero gigante sopra la montagna":** in alto i punti di oggi, enormi e sottili, sopra il paesaggio con la neve che cade; sotto pannelli di vetro che lasciano vedere il paesaggio; la striscia "Gara di oggi" ("Gare di oggi" se sono più d'una; prima "Oggi si gara", cambiato da Luca il 22/11) (manche, pettorali dei tuoi atleti, risultati); la squadra come elenco con bandiera, barretta dei punti e "C" del capitano; niente icona in alto a destra. Lo sfondo è la scena SVG del weekend (H2); il cielo può cambiare (alba la mattina di gara, notte la sera, rosa se sei primo nella lega). Leggibile su ogni sfondo.
- **H2 Sfondi dei weekend** (`assets/grafica/sfondi/`, regole in `sfondi.json`): tutta la settimana di gara, da lunedì a domenica (Luca, 16/11: prima era solo dal giorno della prima gara alla sera dell'ultima), `normale` nelle settimane senza gare; dopo l'ultima gara della settimana resta la sua scena; due località nella stessa settimana: la gara di oggi, nei giorni senza gara la prossima gara degli atleti della tua squadra; se si corre in Italia e all'estero nello stesso periodo vince la località italiana (Luca, 17/12: la gara italiana di oggi prima delle altre di oggi, nei giorni senza gara la prossima gara italiana della settimana); gare in notturna la sera con la scena notturna (`altabadiaN`); vetro col colore `gl`, barra col colore `bar`; Mondiali: Crans-Montana per le due settimane. Campo `sfondo` sulla gara, compilato da `sfondi.json`; gara senza scena: `normale`.
- **Sfondo in tutte le schede (Luca, 16/11):** la scena della settimana corrente (stessa regola di H2) è dietro tutte le schede (Squadra, Leghe, Classifiche, Gare, Profilo), con testo bianco e schede in vetro del colore `gl`; la barra delle schede prende sempre il colore `bar`. Anche la schermata di accesso e la pagina /prova hanno la scena (Luca, 16/11). Le altre pagine che si aprono sopra (listino, regolamento, privacy, pannelli dal basso, admin) restano col fondo chiaro o scuro.
- **H3 Bandiere** di `assets/grafica/bandiere/` (30 nazioni, riquadro 3:2, tagliate al centro) in tutta l'app.
- **A1 Scelta verticale con sciatori illustrati:** lista completa sempre visibile; 6 caselle (3 DONNE, 3 UOMINI) con lo sciatore in piedi su un piccolo paesaggio innevato che respira (sfasato tra le caselle); prima della scelta uomini blu e donne rosa tutti uguali. Aggiungendo un atleta lo sciatore della prima casella libera del suo sesso fa un saltello (circa 0,6 s) e prende i colori della nazione, nell'angolo compare un'etichetta con le iniziali; niente bandiere nelle caselle. Togliendolo torna blu o rosa.
- **A2** scheda atleta, **A5** "Fammi una squadra", **A6** confronto: come prima. **A3** listino: interruttore Uomini/Donne, filtri rapidi e ricerca che perdona gli errori; nessuna scelta dell'ordinamento, sempre per prezzo dal più caro (Luca, 16/11).
- **A4 Budget col gatto delle nevi, senza numeri:** la barra è una pista; il gatto avanza in proporzione ai crediti spesi e dietro lascia la neve battuta a righe, larga quanto la fresa; davanti neve fresca. Se sfori: pista battuta rossa, barra che trema, scritta "Hai sforato il budget".
- **A7 + D6 Presentazione al tramonto rosa:** sei cancelletti; i 6 sciatori entrano uno alla volta in posizione di partenza con i colori della nazione, il capitano per ultimo con la "C"; il nome si scrive lettera per lettera (carattere di sistema, grassetto), coriandoli di neve; "Condividi" (immagine verticale o quadrata con foto della squadra, logo e link) e "Fatto"; circa 4 s, si salta con un tocco.
- **A8 Foto della squadra** (al posto degli stemmi): dalla galleria o dalla fotocamera, ritaglio quadrato, ridotta a 512×512 (massimo 2 MB) prima del caricamento; nella testata della squadra, nelle righe delle classifiche e nell'immagine da condividere; senza foto un cerchio colorato con le iniziali; si cambia o si toglie da Squadra/Profilo. Campo `foto_url` sulla squadra; spazio `foto-squadre` di Supabase Storage, in lettura pubblica, caricamento e cancellazione solo del proprietario.
- **B2** anello del blocco ("Si chiude sab alle 9:30 · prima gara: …"), **B5** punti spiegati, **D1** classifiche animate con la foto della squadra in ogni riga, **D4** inviti (anteprima con nome della lega e "N squadre · si parte dai Mondiali", QR, ingresso automatico), **E3** regolamento interattivo: come prima. Scelta della squadra (18/11): pagina donne, pagina uomini, capitano, riepilogo; omini fissi in alto e lista che scorre sotto; salvataggio automatico appena la squadra è valida (niente pulsante «Salva»).
- **E1 Benvenuto in 4 schermate:** (1) "Scegli 6 sciatori: 3 donne e 3 uomini", tre donne rosa e tre uomini blu che si muovono; (2) "Hai 100 crediti", il gatto percorre la barra da 0 a 100 battendo la pista; (3) "Il capitano vale doppio", sciatore con la "C"; (4) "E ci sono bonus pazzi": lo sciatore scende, incrocia gli sci, perde l'equilibrio, cade e rotolando diventa una palla di neve (un'unica animazione continua di circa 3 s, pose interpolate, niente salto e niente stelline). "Salta" sempre visibile, poi dritti alla scelta della squadra; si rivede dal Profilo.
- **E2** accesso con Google sopra il link via email; niente Apple per ora.
- **E4 Schermate vuote illustrate.** Nessuna lega (versione approvata da Luca il 16/11 dopo otto proposte): seggiovia a sei posti vista di lato, stile a blocchi come il gatto delle nevi, seggiola semplice grigia senza poggia sci; lo sciatore è seduto di profilo sul posto più vicino a noi, rivolto dove va la seggiola, e dietro di lui si vedono i cinque posti vuoti; la seggiola dondola, lui muove le gambe e ogni tanto si gira; passano i piloni con le rulliere (sei ruote per ogni cavo, sia in salita sia al ritorno); niente addetto, niente fumetto; titolo «Da solo in seggiovia?» (scelto da Luca il 16/11); testo "Crea la tua lega e porta in quota anche i tuoi amici."; pulsante "Crea una lega". Nessun punto: il gatto delle nevi rosso attraversa la pista, davanti neve fresca, dietro battuta a righe; poi la pista resta battuta qualche secondo e si ricomincia; "La neve è ancora fresca" / "Le prime tracce arriveranno con i punti della prima gara."
- **E5** "Aggiungi alla schermata Home" (solo iPhone/Safari, dopo il primo salvataggio), con manifest, icone e schermata d'avvio.

### Ondata 2 (prima dei Mondiali se c'è tempo, altrimenti subito dopo)
- **B4** "La tua giornata" a storie; **B7** scheda Gare con carte delle giornate tutte dello stesso colore, bandierina e, sullo sfondo, la miniatura della scena del weekend, orari italiani, lista di partenza/classifica, "Dove vederla" con link alla diretta su RaiPlay (solo link); **C1** modalità "Oggi" (partenza stimata, mai il live timing FIS; la notifica "Tra circa 5 minuti scende X" è stata tolta il 23/11); **C2** punti quasi in diretta (dal 21/11 aggiornati ogni 10 minuti durante le gare, per stare nei minuti gratuiti di GitHub); **F1** notifiche push (dal 23/11 nessun limite giornaliero e nessun numero scritto; di default attive solo «Cambio e blocco» e «Punti a fine gara», dopo ogni gara con un tuo atleta; «Inizio gara» – gara, prima e seconda manche – spenta di default; niente 23–8 tranne il blocco, permesso dopo il salvataggio; dal 16/11 anche alle 19 della sera prima del giorno del blocco «hai ancora il tuo cambio» (la mattina del blocco se quella sera la giornata non è ancora aperta; toccandolo si apre la modifica della squadra), solo a chi non l'ha ancora usato o ha ancora cambi illimitati, stesso interruttore del blocco, rinominato «Cambi e blocco»); **F5** calendario .ics (dal 17/12 il riquadro «Aggiungi al calendario» è tolto dal Profilo, su richiesta di Luca; il file .ics resta aggiornato per chi l'aveva già aggiunto); **F6** animazione d'avvio sotto il secondo, con il logo.

### Con l'app iPhone nativa (non ora)
F2 Live Activity e Dynamic Island, F3 widget, F4 vibrazioni, icona d'oro per il Re del mese, accesso con Apple.

### Non fare
Scartate: B1, B3, C3, C4, D2, D3, D5, G1, G2, G3, G4. Annullati: pixel art, stemmi e loro editor. Rimandata: B6 bacheca dei trofei. Da confermare entro dicembre (non implementare): G5 "Mondiali gara per gara".

## 6. Fasi di sviluppo
1. Setup: progetto Expo (TypeScript, Expo Router) in questa cartella, repository Git e GitHub, progetto Supabase collegato, `.env`.
2. Modulo punteggi puro con test (incluso il caso da 598 punti).
3. Database Supabase: tabelle, RLS, dati di prova (listino e calendario 2026/27).
4. Accesso e listino atleti.
5. Creazione e gestione squadra (budget, 3+3, capitano, cambi, blocco).
6. Admin: risultati, bonus giuria, ricalcolo.
7. Classifiche e leghe.
8. Pubblicazione della versione web e test con la lega pilota.

## 7. Fuori dall'MVP
Premi da sponsor, pagamenti/premium, notifiche push avanzate, prezzi variabili, gare a squadre, altre discipline (fondo, biathlon), pubblicazione negli store.
