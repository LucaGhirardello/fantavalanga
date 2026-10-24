# FantaValanga – istruzioni per Claude Code

FantaValanga è un fantasy game gratuito sulla Coppa del Mondo di sci alpino, nello stile del FantaSanremo.
Proprietario del progetto: Luca Ghirardello (non è uno sviluppatore: spiega le cose in modo semplice, in italiano).

## Documenti da leggere prima di lavorare
- `docs/SPEC.md`: specifica completa (regolamento, dati, schermate, fasi). È la fonte di verità sulle regole del gioco.
- `docs/STATO.md`: stato del progetto. Va aggiornato alla fine di ogni passo, in poche righe: cosa è fatto, decisioni prese con Luca, domande aperte, prossimo passo.

## Ambiente
- Windows 10, PowerShell. Cartella del progetto: `D:\2.Progetti\fantavalanga`.
- Node.js 24 LTS, npm 11, Git 2.56 già installati. Account GitHub, Supabase ed Expo già creati (progetto Expo "Fanta Valanga").
- Il PC ha 8 GB di RAM: niente emulatori Android pesanti. Si prova l'app sul telefono con Expo Go e nel browser.

## Convenzioni
- Interfaccia dell'app in italiano; codice, nomi di variabili e commit in inglese.
- Nome tecnico neutro nel codice: `skigame` (il nome commerciale FantaValanga compare solo nelle stringhe dell'interfaccia, centralizzate in un unico file, così resta facile da cambiare).
- Stack: React Native + Expo (TypeScript, Expo Router), Supabase (Postgres, Auth, RLS, edge functions).
- La logica dei punteggi va in un modulo puro e testato (`src/scoring/`), con test automatici. Il caso d'esempio della SPEC (598 punti) deve essere un test.
- Mai salvare chiavi o password nel codice: usa `.env` (escluso da Git) e le variabili d'ambiente di Expo/Supabase.
- Supabase: "Automatically expose new tables" è disattivato e "Enable automatic RLS" è attivo. Ogni nuova tabella va creata con GRANT espliciti (ai ruoli `anon`/`authenticated` solo dove serve) e policy RLS esplicite; senza GRANT la tabella non è raggiungibile dall'app.
- Non cambiare le regole del gioco senza chiedere a Luca: se una regola è ambigua, chiedi.
- Lavora a piccoli passi, con un commit per ogni passo funzionante. Prima di azioni irreversibili (cancellare dati, pubblicare, spendere soldi) chiedi conferma.
