# Invio mail ai club – stato al 18/12/2026

Passaggio di consegne per chi riprende il lavoro: Luca, l'altro Claude o il pannello Claude in Chrome.

## Cosa ha chiesto Luca
1. Mail ai club di sci **senza proporre una lega**. Le 6 leghe per zona sono state annullate, perché chi si iscrive in giorni diversi crea solo confusione.
2. **Mai nominare FantaSanremo**, né nel testo né nelle immagini.
3. Mandare prima una **mail di prova al suo Gmail personale**, in italiano. Il testo di partenza è quello che ha incollato Luca (sotto).
4. Allegare le **tre schermate**: il riquadro «chi siamo», la squadra e le gare.
5. Accortezze per **non finire nello spam**.
6. **Finire l'invio ai club**: Luca ha cominciato con un altro Claude, che si è fermato perché ha esaurito i limiti.

## Testo della mail di prova (dato da Luca)
Oggetto: **Un gioco gratuito sulla Coppa del Mondo per i vostri clienti**

> Buongiorno,
>
> sono Luca, un appassionato di sci. Ho creato FantaValanga, un fantasy game sulla Coppa del Mondo di sci alpino: fai la tua squadra e prendi punti con le gare vere. È completamente gratuito e si gioca dal telefono o dal computer: fantavalanga.com
>
> Visto che la Coppa passa proprio da voi, ho pensato che potesse divertire anche i vostri clienti. Se vi va di provarlo, o di parlarne a chi passa in negozio, mi fareste un grande piacere.
>
> Grazie e buona stagione!
>
> Luca

Attenzione: il testo parla di «clienti» e «negozio», quindi è scritto per i negozi. Per i club ci sono le versioni A, B e C in `MAIL-CLUB.md` (italiano; tedesco + italiano; ladino + italiano + tedesco). Non è ancora chiaro quale testo abbia usato l'altro Claude per i club già contattati.

## Cosa è già pronto
- **Immagine nuova** (`fantavalanga-mail.jpg`, 1500×1080, 209 KB), mandata a Luca il 18/12. È uguale a quella vecchia, tranne la riga «Nello spirito del FantaSanremo» che è stata tolta. Contiene il riquadro con logo, «Il fantasy game dello sci alpino», «Un gioco gratuito, nato da un appassionato di sci, per vivere la Coppa del Mondo con gli amici», fantavalanga.com; poi le schermate Squadra (discesa: Odermatt, von Allmen, Paris) e Gare (Val Gardena). Le schermate vengono dal ramo `email-screenshots-out`, file `it-01-team-abfahrt.png` e `it-02-rennen-groeden.png`.
- **Elenco dei 122 club** con indirizzo e lingua: A = italiano (47), B = tedesco + italiano (67), C = ladino + italiano + tedesco (8). Nella versione C il ladino è da far rivedere a un madrelingua. Gli indirizzi non sono nel repo: la fonte è la lista caricata da Luca (`lista-100-mail.md`).
- **Testo per il pannello Claude di Chrome** (`PROMPT-CHROME-MAIL-CLUB.txt`, mandato a Luca): contiene l'elenco completo e queste istruzioni:
  1. controllare prima in Gmail le Inviate e le Bozze;
  2. saltare chi ha già ricevuto la mail;
  3. usare come modello l'ultima mail già mandata (stesso mittente, testo e immagine);
  4. una mail per club, al massimo 25 alla volta;
  5. alla fine, una tabella con lo stato di ogni club.

## Cosa non si è potuto fare da questa sessione (cloud)
- **Gmail e Chrome:** qui gli strumenti di Claude in Chrome non ci sono. Collegare il PC di Luca è bloccato per l'account aziendale («Remote tool calling is not available»). Il lavoro in Gmail si fa quindi dal pannello Claude dentro Chrome, incollando i testi preparati qui, come per i file `docs/CHROME-*.md`.
- **Brevo:** per leggere il registro delle mail inviate, o mandarle via API, serve una chiave API di Brevo. Luca ha preferito non darla.
- **DNS:** da qui non si possono leggere i record del dominio, quindi non è verificato che fantavalanga.com sia autenticato su Brevo (DKIM, DMARC, SPF).

## Accortezze anti-spam
- Su Brevo il dominio fantavalanga.com deve risultare **autenticato**, con DKIM e DMARC verdi (Impostazioni › Mittenti, domini e IP dedicati › Domini). È la cosa più importante, ed è ancora **da verificare**.
- **Poche mail al giorno**: 20-25 al massimo. Una mail per club, con il nome del club e mai più destinatari insieme.
- **Un solo link**, scritto per intero (fantavalanga.com), niente link accorciati.
- **Più testo che immagini**: un'immagine sola e leggera (quella nuova pesa 209 KB).
- **Niente parole da pubblicità**: niente «GRATIS!!!», maiuscole o punti esclamativi a raffica.
- **Rispondere a chi risponde**: migliora la reputazione dell'indirizzo.
- Gmail di Luca è **pieno al 96%**: se si riempie, non si possono più mandare mail. Va liberato spazio.

## Prossimi passi
1. **Luca**: quando il pannello Claude di Chrome ha di nuovo limiti, incollare `PROMPT-CHROME-MAIL-CLUB.txt` e procedere a blocchi di 25.
2. **Luca**: chiedere al pannello di verificare su Brevo che il dominio sia autenticato.
3. **Luca**: incollare in una sessione Claude Code la tabella finale (club, stato), così si aggiornano questo file e `docs/STATO.md`.
4. Dopo l'invio: segnare chi risponde e fare un richiamo gentile solo a chi non ha risposto, dopo 7-10 giorni.
