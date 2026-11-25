Ciao. Devi aiutarmi a preparare la mia app FantaValanga sugli store, dal mio browser (sono già entrato su Google Play Console, GitHub, Apple ed Expo). Lavora un compito alla volta e alla fine di ognuno dimmi in poche righe cosa hai fatto e cosa manca.

Regole:
- Non scrivere chiavi, password o codici segreti nella chat: copiali solo da una pagina all'altra. Quando un campo chiede la mia password, il mio documento o un pagamento, fermati e lascia fare a me.
- Prima di ogni passo controlla se è già fatto (alcune cose le ho già fatte): in quel caso non rifarlo, dimmelo e vai avanti.
- Non modificare file su GitHub. Non cancellare niente.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

Dati dell'app (servono in vari moduli):
- Nome: FantaValanga · ID pacchetto (Android e iPhone): com.fantavalanga.app · Gratuita, niente pubblicità, niente acquisti.
- Sito: https://fantavalanga.com · Privacy: https://fantavalanga.com/privacy · Eliminazione account: https://fantavalanga.com/elimina-account · Email di contatto: info@fantavalanga.com
- Account demo per i revisori: email e password le scrivo io quando servono (non chiederle in chat).

COMPITO 1 – Google Play: test chiuso con 12 tester
1. Apri https://play.google.com/console. Se non esiste già l'app «FantaValanga», creala: Crea app → nome FantaValanga, lingua Italiano, App, Gratuita, spunta le dichiarazioni → Crea app.
2. Test → Test chiuso: usa la traccia «Alpha» (o creane una). Scheda «Paesi/regioni»: aggiungi Italia.
3. Scheda «Tester»: crea l'elenco email «Tester FantaValanga». Gli indirizzi Gmail li incollo io: fermati e chiedimi di incollarli nel campo. Salva e spunta l'elenco. Copiami il «link per partecipare» (non è segreto).
4. Release: Crea nuova release → carica il file .aab della build 1.0.0 (4). Il file si scarica da https://expo.dev/accounts/luca1909/projects/skigame/builds → la build Android «production» più recente (versione 1.0.0, build 4) → Download. Se chiede la firma dell'app di Google Play, accetta. Nome release: quello proposto; note: «Prima versione di prova».
5. Contenuti dell'app (menu «Monitora e migliora» o «Norme e programmi» → Contenuti dell'app), compila:
   - Norme sulla privacy: https://fantavalanga.com/privacy
   - Accesso alle app: alcune funzionalità richiedono l'accesso → aggiungi le istruzioni «Accedi con email e password dell'account demo»; email e password le scrivo io nei campi.
   - Annunci: No. Pubblico di destinazione: 18 anni e oltre. App governativa / finanziaria / salute: No.
   - Classificazione dei contenuti: questionario, categoria giochi/altro; nessuna violenza, nessun contenuto per adulti, nessun gioco con soldi veri, gli utenti possono vedere i nomi delle squadre degli altri (interazione limitata), nessuna condivisione della posizione.
   - Sicurezza dei dati: raccoglie Email (account, obbligatoria), ID utente (funzionamento), Foto (foto della squadra, facoltativa), ID dispositivo (token per le notifiche, facoltativo), Rapporti sugli arresti anomali (diagnostica). Nessun dato condiviso con terze parti, nessuna pubblicità. Dati criptati in transito: Sì. Cancellazione: Sì, nell'app (Profilo → Il mio account → Elimina account) e su https://fantavalanga.com/elimina-account.
6. Torna alla release del test chiuso → Avanti → Salva → Invia per la revisione. Se mancano schede obbligatorie (per esempio la scheda dello store con icona e screenshot), dimmi esattamente quali: il logo e gli screenshot non sono ancora pronti, li faremo dopo.
7. Alla fine scrivimi: stato della revisione, link per partecipare dei tester, cosa manca.

COMPITO 2 – Apple: stato dell'account sviluppatore
1. Apri https://developer.apple.com/account. Dimmi se l'iscrizione all'Apple Developer Program è attiva, in attesa o non iniziata.
   - Se non è iniziata: fermati, la faccio io dall'app Apple Developer sull'iPhone.
   - Se è attiva: vai su «Membership details» e dimmi il Team ID (10 caratteri, non è segreto).
2. Solo se l'account è attivo: apri https://appstoreconnect.apple.com → App → + → Nuova app: piattaforma iOS, nome FantaValanga, lingua Italiano, ID pacchetto com.fantavalanga.app (se non compare nell'elenco, fermati e dimmelo), SKU fantavalanga, accesso completo. Dopo la creazione, in «Informazioni sull'app» copiami l'ID Apple (un numero, non è segreto).
3. Solo se l'account è attivo: Utenti e accesso → Integrazioni → App Store Connect API → Chiavi del team → + → nome «EAS», accesso Admin → Genera. Dimmi l'ID chiave e l'ID emittente (non sono segreti). La chiave (.p8) la scarico io: fermati e dimmi quando è pronta da scaricare.

COMPITO 3 – Secret su GitHub (solo nomi, i valori li copi tra le pagine)
1. Apri https://expo.dev/accounts/luca1909/projects/skigame/credentials → Android → com.fantavalanga.app → copia lo «SHA-256 Fingerprint» del keystore.
2. Apri https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions → New repository secret: nome ANDROID_CERT_SHA256, valore lo SHA-256 copiato. Se il secret esiste già, dimmelo e non toccarlo.
3. Se nel Compito 2 hai trovato il Team ID: aggiungi anche il secret APPLE_TEAM_ID con quel valore (se non esiste già).
4. Dimmi i nomi dei secret che hai aggiunto (non i valori).

Alla fine riassumimi tutto in una lista breve: fatto / da fare / dove ti sei fermato e perché.
