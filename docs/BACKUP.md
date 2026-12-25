# Backup del database

Il piano gratuito di Supabase non fa backup. Ogni notte (l'orario previsto è le 3:17 in Italia, ma GitHub spesso parte ore dopo) il workflow **«DB backup»** salva una copia del database come allegato della sua esecuzione su GitHub, conservato **14 giorni** (se cambia, va aggiornata anche l'informativa privacy, in tutte le lingue). Si può lanciare anche a mano: Actions → «DB backup» → Run workflow.

La copia è **cifrata** (gpg, AES-256): chi la scarica senza la password vede solo dati illeggibili. Va trattata comunque come riservata.

## La password dei backup
- È il secret `BACKUP_PASSPHRASE` del repository (Settings → Secrets and variables → Actions): almeno 24 caratteri casuali, creati e salvati in un gestore di password.
- GitHub non la mostra più dopo averla salvata: **se si perde, i backup non si aprono**. Tenerla quindi anche fuori da GitHub.
- Non scriverla mai nel codice, in una chat o in un documento.
- Se manca o è troppo corta, il workflow si ferma con un errore prima di leggere i dati.
- Se si cambia, le copie vecchie si aprono ancora solo con la password vecchia.

Ogni copia contiene 3 file:
- `roles.sql` – i ruoli del database;
- `schema.sql` – tabelle, funzioni, permessi e policy;
- `data.sql` – tutti i dati: squadre, leghe, gare, risultati, punti, gli account (schema `auth`, senza gli accessi aperti e i codici di accesso: dopo un ripristino si rientra con un nuovo accesso) e l'elenco delle foto (schema `storage`).

I file delle foto delle squadre (Storage) non sono nel backup, solo il loro elenco: si possono ricaricare dagli utenti; i dati delle gare si ricostruiscono dall'import FIS.

## Scaricare una copia
GitHub → Actions → «DB backup» → apri l'esecuzione della notte che ti serve → in fondo, **Artifacts** → `db-backup-…` (file zip). Dentro c'è `db-backup.tar.gz.gpg`.

## Aprire una copia
Con Git Bash su Windows (installato insieme a Git, contiene già `gpg`), nella cartella del file:
```bash
mkdir backup
gpg --pinentry-mode loopback --decrypt db-backup.tar.gz.gpg | tar -xz -C backup
```
Chiede la password dei backup («Enter passphrase»; mentre si scrive non compare nulla). I file aperti contengono dati personali: cancellarli appena non servono più.

## Ripristinare (solo in caso di disastro: lo fa Claude Code o uno sviluppatore)
Su un progetto Supabase **nuovo e vuoto** (mai sopra quello in uso, se funziona ancora):
1. Aprire la copia come sopra ed entrare nella cartella `backup`.
2. Prendere la stringa di connessione del nuovo progetto (Connect → Session pooler, con la password).
3. Eseguire, in quest'ordine:
   ```bash
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -f roles.sql
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -f schema.sql
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -c "set session_replication_role = replica" -f data.sql
   ```
   `session_replication_role = replica` evita che i controlli tra tabelle blocchino il caricamento nell'ordine dei file.
4. Aggiornare indirizzo e chiavi del nuovo progetto nei secret di GitHub (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`) e nelle impostazioni Auth (Site URL, Redirect URLs, provider Google/Apple, SMTP Brevo), poi ripubblicare sito e app.

Guida ufficiale: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
