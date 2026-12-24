Ciao. Devi aiutarmi ad applicare una modifica al database della mia app FantaValanga, dal mio browser (sono già entrato su GitHub). Il repository è https://github.com/LucaGhirardello/fantavalanga.

Regole:
- Non scrivere chiavi o password nella chat.
- Non toccare niente su Supabase: si fa tutto da GitHub.
- Non modificare file del repository: se un test fallisce, fermati e copiami l'errore.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

COMPITO – Applicare la migrazione «foto solo dal nostro Supabase»
1. Apri https://github.com/LucaGhirardello/fantavalanga/actions e, nella colonna a sinistra, il workflow «DB migrate».
2. Premi «Run workflow», lascia NON spuntata la casella «Apply the migrations» e avvialo. Aspetta che finisca (spunta verde).
3. Apri il run e controlla nel registro che la migrazione elencata sia esattamente una: «20261224120000_photo_host.sql». Se ce ne sono altre, oppure nessuna, fermati e dimmelo.
4. Solo se il punto 3 è a posto: ripeti «Run workflow», questa volta con la casella «Apply the migrations» SPUNTATA. Aspetta la fine.
5. Dimmi se è verde. Se è rosso, copiami le ultime righe dell'errore (non contengono segreti).

Alla fine riassumimi in una riga: esito del controllo (punto 3) ed esito dell'applicazione (verde/rosso).
