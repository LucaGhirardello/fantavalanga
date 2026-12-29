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

Video girato da Chiara il 26/12 sulla build 15 (4:33, via WhatsApp): controllato fotogramma per fotogramma, c'è tutto. I tempi qui sotto sono quelli del video. Le Notes per i revisori le scrive «iOS upload → review-notes» (`scripts/asc-review-text.mjs`). Il video lo allega su App Store Connect (App Review Information → Allegato) «iOS upload → review-video», che lo riceve solo cifrato con una chiave usa e getta: nel repository, che è pubblico, non c'è mai in chiaro. «iOS upload → review-resubmit» rimanda la versione in revisione dopo aver controllato build, note e video.

1. Screen recording: attached to the App Review Information (FantaValanga-screen-recording-build-15.mp4). It was captured on a physical iPhone with TestFlight build 1.0.0 (15), the build under review. The app follows the device language, so the recording is in Italian. It starts by launching the app and shows:
- 0:05 account registration and login. They are the same screen: the user enters their email and the one-time code we send (or uses Sign in with Apple or Google). A new email creates the account, an existing one signs in.
- 0:48 creating a team (name, six athletes, captain)
- 1:50 standings and another player's team card
- 2:24 reporting that team's name ("Segnala nome o foto")
- 2:45 blocking that player ("Blocca questo giocatore"): their team immediately becomes "Squadra nascosta" (hidden team), without name or photo, also in the standings
- 3:12 unblocking
- 3:39 creating a league with its invite code
- 4:03 account deletion (Profile > Elimina account > confirmation), back to the sign-in screen
There is no paid content.

2. Purpose and audience: FantaValanga is a free fantasy game about the Alpine Ski World Cup, for adult ski fans (mainly in Italy and the Alps). Players pick six real athletes (three men and three women) within a budget, choose a captain and score points automatically from the official race results; they can compete with friends in private leagues. There are no prizes, no betting, no ads and no purchases.

3. Access: sign in with the demo account in the App Review Information. On the login page tap "Have a password? Log in with email and password" ("Hai una password?" in Italian), then enter the demo email and password; the account already has a team and a league. The app follows the device language. Main tabs: Team, Standings (tap a team to open its card), Leagues (create or join with an invite code), Races (race calendar and results), Profile (account, language, notifications; account deletion under Profile → My account → Delete account).

4. External services: Supabase (database, authentication, file storage for team/league photos), Sign in with Apple, Google Sign-In, Brevo (sign-in emails), Apple Push Notification service via Expo (optional race notifications), Sentry (crash reports). Race results are public data from the FIS (International Ski Federation) website, imported automatically.

5. Regional differences: none. The app works the same in all regions; the interface is available in Italian, English, German, French, Slovenian and Ladin.

6. Protected material / regulated industry: not applicable. The app shows athletes' names, nationalities and public race results (factual sports data); it uses no athlete photos, no FIS logos or trademarks, and no betting or gambling.

7. In-App Purchase: none. The app is completely free.

User-generated content (Guideline 1.2): the only user content is team and league names and photos. Any player can report a name or photo from the team card ("Report name or photo"), and can block a player ("Block this player"), which immediately replaces that player's team name and photo, and those of the leagues they created, with neutral ones for the person who blocked; reporting stays available. Blocking also reports that team to the developer automatically. Reports and blocks reach the developer in an admin panel, with a push notification, where offensive names are replaced with neutral ones and photos are removed. Contact: the support link on the App Store page and the in-app feedback form.
