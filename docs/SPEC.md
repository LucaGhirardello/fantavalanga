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
- Budget 100 crediti, non superabile (non serve spenderlo tutto).
- Una squadra per account. Ci si può iscrivere in qualsiasi momento, anche a stagione iniziata (vedi 3.7).

### 3.2 Prezzi
- Prezzo = 5 + (punti classifica generale CdM 2025/26 ÷ 55), arrotondato all'intero, minimo 5, massimo 35.
- Senza punti l'anno prima: 5 crediti.
- Rientro da infortunio: se nella stagione precedente l'atleta ha disputato meno della metà delle gare nelle sue discipline per infortunio, si usa la media dei punti delle ultime due stagioni (es. Brignone: 1.594 e 101 → 20 crediti).
- Prezzi fissi per tutta la stagione; vendendo un atleta torna il prezzo d'acquisto.

Listino automatico (deciso da Luca il 24/10/2026):
- Listino di partenza: tutti gli atleti con punti CdM 2025/26, più tre eccezioni scelte da Luca perché protagonisti che rendono più divertente la scelta iniziale: Brignone, Vonn e Hirscher (solo loro). Il loro prezzo segue la regola dei rientri (media delle ultime due stagioni): Brignone 20, Vonn 13, Hirscher 5.
- Nel listino gli atleti sono mostrati dal più popolare, misurato con le visite alle pagine Wikipedia (en, de, it, fr) negli ultimi 60 giorni (limite dell'API di Wikipedia); il dato si può ricalcolare durante la stagione (`npm run seed:popularity`).
- Durante la stagione il listino si aggiorna da solo leggendo le liste di partenza ufficiali FIS di ogni gara: chi compare e non è in listino viene aggiunto in automatico (esordienti, wild card, rientri da infortunio o dal ritiro, es. Brignone, Vonn, Hirscher). Nessun intervento manuale richiesto.
- Prezzo di chi viene aggiunto: formula sulla media dei punti delle ultime due stagioni (stessa regola dei rientri da infortunio), sempre con minimo 5 e massimo 35. Un esordiente costa 5.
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
- Ogni settimana di gara: capitano (tutti i suoi punti ×2, compresi bonus e malus). Se il capitano non parte in nessuna gara della settimana, quella settimana nessun ×2.
- Niente vicecapitano (deciso da Luca il 06/11/2026; prima il vice prendeva il ×2 se il capitano non partiva).
- Il capitano si cambia gratis ogni settimana; se non scelto resta quello della settimana precedente.

### 3.5 Bonus e malus
Automatici (dai risultati ufficiali):
| Codice | Evento | Punti |
|---|---|---|
| SURPRISE_WIN | Vince con pettorale ≥ 31 | +30 |
| SURPRISE_PODIUM | 2° o 3° con pettorale ≥ 31 | +15 |
| DOUBLE | Vince due gare nella stessa settimana | +15 |
| DOMINATOR | Vince con più di 1,00 s sul secondo | +10 |
| BEST_RUN2 | Miglior tempo di seconda manche (SL, GS) | +10 |
| COMEBACK | Guadagna almeno 10 posizioni nella seconda manche | +10 |
| HOME_HERO | Italiano sul podio in una gara in Italia | +10 |
| FIRST_POINTS | Primi punti in carriera in CdM (entra nei 30) | +10 |
| PHOTO_FINISH | 2° a 0,05 s o meno dal vincitore | +5 |
| DSQ | Squalifica | −15 |
| DNF | Non arriva (inforca, salta porta, cade) | −10 |
| DNQ_RUN2 | Non si qualifica per la seconda manche | −5 |

Della giuria (assegnati entro 48 ore dall'admin, che guarda le gare in TV o i post Instagram; link al video/immagine o nota facoltativi, deciso da Luca il 04/11/2026). L'elenco qui sotto è quello di partenza: l'admin può cambiare punti e nomi, aggiungere o disattivare bonus durante la stagione (per tenerli divertenti). Il cambio vale per i bonus assegnati da quel momento; quelli già assegnati mantengono i loro punti. Obiettivo (fase 6): proposta automatica dalle foto dell'account Instagram FIS, con l'admin che può sempre aggiungere o togliere bonus a mano.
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
- Punti provvisori la sera della gara, definitivi dopo 48 ore.

Chiarimenti confermati da Luca (24/10/2026):
- DOUBLE: +15 una sola volta a settimana, anche con 3 o più vittorie.
- COMEBACK: si confronta la posizione dopo la 1ª manche con la posizione finale.
- Chi non si qualifica per la 2ª manche (DNQ_RUN2) non è "arrivato al traguardo": niente bonus giuria.
- Finali: oltre il 15° posto 0 punti base, ma i bonus automatici valgono; FIRST_POINTS solo se l'atleta prende punti base.
- Tetto giuria di 15 punti: i bonus si contano nell'ordine di assegnazione fino a 15 (es. SAMBA 10 + SKIS_UP 5 + FAN_GIFT 5 = 15).

### 3.6 Mercato e scadenze
- Settimana di gara: lunedì–domenica; tutte le gare della settimana formano una "giornata".
- Formazione e capitano si bloccano 1 ora prima della prima gara della settimana e si sbloccano dopo l'ultima (deciso da Luca il 06/11/2026; prima 30 minuti).
- 1 cambio gratuito a settimana, che non si accumula: se non si usa, si perde. Niente cambi extra a pagamento e niente jolly (deciso da Luca il 06/11/2026; prima: accumulabile fino a 2, jolly una volta a stagione). Quindi, dalla seconda giornata della propria squadra, al massimo 1 cambio a settimana.
- Prima della propria prima giornata (anche per chi entra a stagione iniziata): cambi illimitati.
- Un cambio è valido solo se la squadra resta entro 100 crediti e con 3 uomini + 3 donne.

Dettagli confermati da Luca (25/10/2026):
- Orario di blocco: 1 ora prima della prima gara della settimana; se l'orario di partenza non è ancora noto si stima una partenza alle 10:00 italiane (blocco alle 9:00), poi sostituita dall'orario FIS.
- Sblocco: a mezzanotte (ora italiana) dopo il giorno dell'ultima gara della settimana.
- Cambi: si contano gli atleti presenti nella nuova formazione che non c'erano nella giornata precedente; se uno torna indietro sulle proprie scelte prima del blocco, il cambio non conta.
- La prima giornata di una squadra è quella del suo primo salvataggio; una squadra che non ha ancora giocato può modificare la formazione anche mentre è in corso una giornata.
- Se il capitano non viene cambiato, vale quello della giornata precedente.

### 3.7 Entrare a stagione iniziata
Principio: meno limitazioni possibili. Ci si iscrive in qualsiasi momento, senza penalità.
- La squadra parte dalla prima giornata non ancora bloccata.
- Listino, prezzi e budget uguali per tutti, fissati a inizio stagione.
- Fino al blocco della sua prima giornata la squadra ha cambi illimitati; poi regole normali (1 cambio a settimana).
- Classifica generale: contano i punti fatti (chi entra tardi parte indietro).
- Classifica di giornata e classifica del mese: tutti alla pari.
- Leghe private: chi crea la lega sceglie la giornata di partenza (default: la giornata corrente); la classifica della lega somma solo i punti da quella giornata. Si può entrare in una lega in qualsiasi momento.

### 3.8 Leghe e classifiche
- Classifica generale (tutte le squadre), classifica di giornata (badge "Re della giornata"), classifica del mese (badge "Re del mese"), speciale Mondiali (solo gare dei Mondiali).
- Leghe private con codice invito, fino a 10 leghe per squadra. Chi crea la lega ne è l'admin (rinomina, rimuove squadre, chiude, sceglie la giornata di partenza).
- Spareggi: più giornate vinte → più punti nell'ultima giornata disputata → squadra creata prima.
- Super Lega (deciso da Luca il 05/11/2026): classifica delle leghe con almeno 3 squadre; ogni lega vale la media dei punti delle sue squadre dalla giornata di partenza della lega (gli stessi punti della sua classifica). A pari media: più squadre, poi la lega creata prima. Sono pubblici solo nome della lega, numero di squadre e media.
- Classifica atleti: punti FantaValanga di ogni atleta (piazzamento, bonus e malus, senza il ×2 del capitano), in stagione o per giornata.
- Decisi da Luca (04/11/2026): nella classifica del mese una giornata conta nel mese della sua domenica (es. 30/11–6/12 → dicembre); nelle classifiche si vede solo il nome della squadra. Giornate vinte: quelle in cui la squadra ha fatto più punti tra le squadre di quella classifica (a pari merito, contano per tutte). Speciale Mondiali: le giornate fatte solo di gare dei Mondiali.

### 3.9 Gare valide e casi particolari
- Valgono le gare individuali di Coppa del Mondo (SL, GS, SG, DH) maschili e femminili e le gare individuali dei Mondiali. Escluse: gare a squadre, combinate a squadre, paralleli.
- Gara annullata: nessun punto. Gara recuperata: conta nella settimana in cui si disputa. Gara interrotta: vale se la FIS pubblica una classifica ufficiale.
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
Struttura dell'app (decisa da Luca il 05/11/2026, sul modello dell'app del FantaSanremo; grafica, testi e regole restano di FantaValanga): 5 schede in basso, Squadra · Leghe · Super Lega · Gare · Regolamento; in alto a sinistra 🏆 apre le Classifiche, a destra ☰ apre il menu (profilo, classifiche, i miei punti, classifica atleti, quotazioni, calendario, regolamento, pannello admin, esci).
1. Accesso (email + magic link) e scelta nome squadra.
2. Regolamento in breve (onboarding).
3. Crea squadra: listino con filtri (uomini/donne, disciplina, prezzo, nazione), barra del budget, controllo 3+3.
4. La mia squadra: atleti, capitano, cambi disponibili (niente riquadro con giornata, orario di blocco e conto alla rovescia: deciso da Luca il 06/11/2026, sono nel regolamento e nella scheda Gare).
5. Calendario e risultati: gare della settimana, dettaglio gara con punti per atleta e bonus.
6. Classifiche: generale, di giornata e del mese.
7. Leghe: crea (con giornata di partenza), entra con codice in qualsiasi momento, classifica della lega, condivisione del codice (WhatsApp).
8. Admin: tutto deve funzionare senza interventi manuali. Risultati e nuovi atleti arrivano in automatico dai dati ufficiali FIS (liste di partenza e classifiche), con il caricamento da tabella/CSV come riserva. L'admin può comunque: segnare DNF per infortunio, aggiungere/togliere bonus giuria, modificare il catalogo dei bonus giuria, correggere atleti/prezzi/calendario, ricalcolare i punti.

## 5b. Esperienza e grafica (proposte scelte da Luca il 7/11/2026)
Le regole di gioco restano quelle decise il 6/11 (solo capitano ×2, 1 cambio a settimana non accumulabile, niente jolly, blocco 1 ora prima). Dove queste proposte contraddicono scelte precedenti di grafica e struttura (tema scuro unico, schede in stile FantaSanremo, riquadro della giornata tolto, contatore crediti, bordi colorati di Mondiali/Finali), valgono queste del 7/11. Lega di prova dal 1/2/2027 (Mondiali di Crans-Montana): Ondata 1 online entro metà gennaio. Sprite pixel art in `assets/pixel/` (segnaposto; ingrandire solo a fattori interi, senza smussatura).

Ondata 1 (prima della lega di prova)
- S1 Base grafica iOS: carattere di sistema, scala 34/22/17/15/13/12, fondo #F2F2F7 con schede bianche, griglia da 8, angoli 16–20; un solo colore del marchio; rosso solo per errori/malus, verde solo per punti guadagnati.
- S2 Titoli grandi che si rimpiccioliscono nella barra traslucida scorrendo.
- S3 Barra delle schede a capsula di vetro con pillola sulla scheda attiva, che si restringe scorrendo. Schede: Squadra, Gare, Classifiche, Leghe, Profilo (Punti dentro Squadra).
- S4 Dettagli in pannelli dal basso (maniglia, metà/tutto schermo).
- S5 Animazioni a molla (pulsanti al 97% al tocco, righe che scivolano); con "Riduci movimento" solo dissolvenze.
- S6 Modalità scura automatica + scelta forzata dal Profilo.
- S7 Niente rotelline: salvataggio ottimistico; caricamenti con animazione segnaposto (palla di neve che rotola), poi quella di Luca e Chiara.
- S8 Accessibilità: Dynamic Type, tocchi ≥ 44 pt, contrasto, etichette per lettori di schermo.
- A1 Scelta squadra verticale: lista completa sempre visibile; in alto 6 caselle (3 Donne, 3 Uomini) con lo sciatore pixel animato; scegliendo un atleta lo sciatore della prima casella libera del suo sesso scappa e compare la bandiera della nazione che sventola, con le iniziali; togliendolo torna lo sciatore.
- A2 Scheda atleta in pannello: età e data di nascita, nazione, altezza, sci, debutto in CdM, vittorie, podi, miglior risultato, coppe e medaglie, prezzo, punti FantaValanga, risultati di stagione. Fonti pubbliche (FIS biografia/risultati, Wikidata) con un import; i dati mancanti non si mostrano.
- A3 Listino: Uomini/Donne, filtri (Slalom, Gigante, SuperG, Discesa, Italiani, Fino a 10, In forma), ordinamento (popolarità, prezzo, punti, forma, punti per credito), ricerca tollerante agli errori, non prendibili attenuati con il motivo ("Ti mancano 4 crediti").
- A4 Budget come sola barra di avanzamento senza numeri, rossa con tremolio se sfori; stile pixel.
- A5 "Fammi una squadra": rulli tipo slot; stili Equilibrata / Tutta Italia / Azzardo; squadre pronte da copiare gestite dall'admin.
- A6 Confronto tra due atleti affiancati, migliore evidenziato, "Prendi".
- A7 + D6 Presentazione della squadra in pixel art al salvataggio (scena notturna, 6 sciatori nei cancelletti, capitano per ultimo con casco d'oro e C, nome scritto lettera per lettera, coriandoli di neve), "Condividi" (immagine per WhatsApp/storie) e "Fatto"; max 4 s, si salta con un tocco.
- A8 Campo stemma con uno stemma di default (set divertente scelto da Luca); l'editor arriva dopo.
- B2 Conto alla rovescia del blocco ad anello (normale >24 h, arancione <24 h, rosso nell'ultima ora), lucchetto al blocco, barra "Hai modifiche non salvate".
- B5 Punti spiegati con etichette colorate (posizione, capitano ×2, bonus giuria, malus) con spiegazione e link alla fonte; "Provvisorio" per 48 ore.
- D1 Classifiche: Generale/Giornata/Mese/Mondiali, podio animato, frecce di variazione, la tua riga evidenziata e fissata in basso, corona al re di giornata/mese.
- D4 Inviti: anteprima del link (Open Graph) con nome lega e numero squadre, codice QR, ingresso automatico dalla registrazione via link.
- E1 Benvenuto in 4 schermate animate con lo sciatore pixel, "Salta" sempre visibile, poi dritti alla scelta squadra.
- E2 Accesso con Google (pronto, da attivare su Supabase); Apple solo con l'app iPhone; il link via email resta.
- E3 Regolamento interattivo: domande con ricerca + simulatore "Prova i punti" con lo stesso modulo dei punteggi.
- E4 Schermate vuote in pixel art con frase e pulsante. Nessuna lega: seggiovia a sei posti con un solo sciatore e l'addetto che sbraccia ("RIEMPITE!"); «Riempite le seggiole, c'è coda!» + "Crea una lega e porta in quota anche i tuoi amici." + "Crea una lega". Nessun punto: gatto delle nevi rosso (lampeggiante arancione, sbuffo dello scarico) che attraversa la pista da sinistra a destra, neve fresca davanti e battuta a righe dietro, pista perfetta qualche secondo e si ricomincia; «La neve è ancora fresca. Le prime tracce arriveranno con i punti della prima gara.» (prototipi nella pagina delle proposte, scheda E4).
- E5 Pannello "Aggiungi alla schermata Home" dopo il primo salvataggio (solo iPhone/Safari), con manifest, icona e schermata d'avvio.

Ondata 2 (prima dei Mondiali se c'è tempo, altrimenti subito dopo)
- B4 "La tua giornata" a storie (totale, eroe, flop, bonus giuria, posizioni nelle leghe, Condividi).
- B7 Scheda Gare: carte delle giornate tutte dello stesso colore con la bandierina, orari italiani, lista di partenza con i tuoi atleti, classifica con i loro punti; "Dove vederla" compilato dall'admin con pulsante alla diretta su RaiPlay (solo link).
- C1 Modalità "Oggi": pettorale dalla lista di partenza e discesa stimata (circa 1 minuto a pettorale, sempre "circa"); niente live timing FIS; notifica facoltativa "Tra circa 5 minuti scende X", spenta di default.
- C2 Punti quasi in diretta: import ogni 5 minuti nelle fasce di gara (pianificatore di Supabase), "X vince!", coriandoli per capitano vincitore o podio.
- F1 Notifiche push: massimo 2 al giorno, interruttore per tipo, niente 23–8 tranne il promemoria del blocco, permesso chiesto dopo il salvataggio.
- F5 Calendario .ics con blocchi (promemoria 1 ora prima) e gare in ora italiana.
- F6 Animazione d'avvio sotto il secondo (segnaposto; la disegna Luca).

Con l'app iPhone nativa: F2 Live Activity e Dynamic Island, F3 widget, F4 vibrazioni, icona d'oro per il Re del mese, accesso con Apple.
Scartate: B1, B3, C3, C4, D2, D3, D5, G1, G2, G3, G4. Rimandate: B6 trofei, editor stemma. Da confermare entro dicembre (non implementare): G5 Mondiali gara per gara.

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
