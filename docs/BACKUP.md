# Backup del database

Il piano gratuito di Supabase non fa backup. Ogni notte (alle 3:17 in Italia) il workflow **«DB backup»** salva una copia completa del database come allegato della sua esecuzione su GitHub, conservato **14 giorni**. Il repository è privato: le copie le vede solo chi ha accesso al repository. Si può lanciare anche a mano: Actions → «DB backup» → Run workflow.

Ogni copia contiene 4 file compressi (`.sql.gz`):
- `roles.sql` – i ruoli del database;
- `schema.sql` – tabelle, funzioni, permessi e policy;
- `data.sql` – i dati (squadre, leghe, gare, risultati, punti…);
- `auth-data.sql` – gli account (schema `auth`: utenti e accessi).

Le foto delle squadre (Storage) non sono nel backup: si possono ricaricare dagli utenti; i dati delle gare si ricostruiscono dall'import FIS.

## Scaricare una copia
GitHub → Actions → «DB backup» → apri l'esecuzione della notte che ti serve → in fondo, **Artifacts** → `db-backup-…` (file zip).

## Ripristinare (solo in caso di disastro: lo fa Claude Code o uno sviluppatore)
Su un progetto Supabase **nuovo e vuoto** (mai sopra quello in uso, se funziona ancora):
1. Decomprimere: `gunzip *.sql.gz`.
2. Prendere la stringa di connessione del nuovo progetto (Connect → Session pooler, con la password).
3. Eseguire, in quest'ordine:
   ```bash
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -f roles.sql
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -f schema.sql
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -c "set session_replication_role = replica" -f auth-data.sql
   psql "$NUOVO_DB_URL" -v ON_ERROR_STOP=1 -c "set session_replication_role = replica" -f data.sql
   ```
   `session_replication_role = replica` evita che i controlli tra tabelle blocchino il caricamento nell'ordine dei file.
4. Aggiornare indirizzo e chiavi del nuovo progetto nei secret di GitHub (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`) e nelle impostazioni Auth (Site URL, Redirect URLs, provider Google/Apple, SMTP Brevo), poi ripubblicare sito e app.

Guida ufficiale: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
