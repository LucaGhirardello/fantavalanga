# Risposta ad Apple – Guideline 2.1, Information Needed (21/12/2026)

Apple (submission 245b5149-e73a-44e1-bd23-d99ba373d084) chiede: un video fatto su un iPhone vero e 6 risposte scritte.
Le risposte vanno in App Store Connect → App Review (risposta al messaggio) **e** nel campo Notes delle informazioni per la revisione
(il campo Notes lo aggiorna «iOS upload → store-fill», con il testo qui sotto).

## Il video (lo fa Luca, sul suo iPhone, con la build che contiene «Blocca»)
Registrazione schermo di iOS (Centro di Controllo → Registra schermo), circa 2–3 minuti, in quest'ordine:
1. Apri l'app da zero (chiusa del tutto prima).
2. Registrazione: «Entra» → accedi con un nuovo account (email o Apple).
3. Crea la squadra: nome, 6 atleti (3 uomini e 3 donne), capitano, conferma.
4. Classifiche: apri la scheda di un'altra squadra → in fondo «Segnala nome o foto» → scegli «Nome offensivo».
5. Nella stessa scheda «Blocca questo giocatore» → «Blocca»: torna alla classifica e mostra la squadra diventata «Squadra nascosta». Poi «Sblocca».
6. Leghe: crea una lega, mostra il codice invito.
7. Esci e rientra (login).
8. Profilo → Il mio account → Elimina account → conferma.
Niente acquisti nell'app: non c'è nulla da mostrare per i contenuti a pagamento.

## Testo da incollare (in inglese, per i revisori)

1. Screen recording: attached (iPhone, iOS latest). It starts from launch and shows sign-up, team creation, reporting a team name, blocking a player, leagues, login, and account deletion.

2. Purpose and audience: FantaValanga is a free fantasy game about the Alpine Ski World Cup, for adult ski fans (mainly in Italy and the Alps). Players pick six real athletes (three men and three women) within a budget, choose a captain and score points automatically from the official race results; they can compete with friends in private leagues. There are no prizes, no betting, no ads and no purchases.

3. Access: sign in with the demo account in the App Review Information. On the login page tap "Have a password? Log in with email and password" ("Hai una password?" in Italian), then enter the demo email and password; the account already has a team and a league. The app follows the device language. Main tabs: Team, Standings (tap a team to open its card), Leagues (create or join with an invite code), Races (race calendar and results), Profile (account, language, notifications; account deletion under Profile → My account → Delete account).

4. External services: Supabase (database, authentication, file storage for team/league photos), Sign in with Apple, Google Sign-In, Brevo (sign-in emails), Apple Push Notification service via Expo (optional race notifications), Sentry (crash reports). Race results are public data from the FIS (International Ski Federation) website, imported automatically.

5. Regional differences: none. The app works the same in all regions; the interface is available in Italian, English, German, French, Slovenian and Ladin.

6. Protected material / regulated industry: not applicable. The app shows athletes' names, nationalities and public race results (factual sports data); it uses no athlete photos, no FIS logos or trademarks, and no betting or gambling.

7. In-App Purchase: none. The app is completely free.

User-generated content (Guideline 1.2): the only user content is team and league names and photos. Any player can report a name or photo from the team card ("Report name or photo"), and can block a player ("Block this player"), which immediately replaces that player's team name and photo, and those of the leagues they created, with neutral ones for the person who blocked; reporting stays available. Blocking also reports that team to the developer automatically. Reports and blocks reach the developer in an admin panel, with a push notification, where offensive names are replaced with neutral ones and photos are removed. Contact: the support link on the App Store page and the in-app feedback form.
