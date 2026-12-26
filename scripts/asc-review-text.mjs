// Notes for Apple's reviewers (App Review Information > Notes). Apple asked for these answers
// in the Notes too (Guideline 2.1, 21/12/2026): docs/APPLE-REVIEW-RISPOSTA.md. At most 4000 characters.
// File name of the screen recording attached to the App Review Information (asc-review-video.mjs).
export const RECORDING_NAME = 'FantaValanga-screen-recording-build-15.mp4';

export const REVIEW_NOTES = `Screen recording: attached to this App Review Information (${RECORDING_NAME}). It was captured on a physical iPhone with TestFlight build 1.0.0 (15), the build under review; the app follows the device language, so the recording is in Italian. It starts by launching the app and shows: 0:05 account registration and login, which are the same screen (the user enters their email and the one-time code we send, or uses Sign in with Apple or Google; a new email creates the account, an existing one signs in); 0:48 creating a team; 1:50 standings and another player's team card; 2:24 reporting that team's name; 2:45 blocking that player (their team immediately becomes "Squadra nascosta", hidden team, without name or photo, also in the standings); 3:12 unblocking; 3:39 creating a league; 4:03 account deletion (Profile > Delete account), back to the sign-in screen. There is no paid content.

Purpose and audience: FantaValanga is a free fantasy game about the Alpine Ski World Cup, for adult ski fans (mainly in Italy and the Alps). Players pick six real athletes (three men and three women) within a budget, choose a captain and score points automatically from the official race results; they can compete with friends in private leagues. There are no prizes, no betting, no ads and no purchases.

Access: sign in with the demo account in the App Review Information. On the login page tap "Have a password? Log in with email and password" ("Hai una password?" in Italian), then enter the demo email and password; the account already has a team and a league. The app follows the device language. Main tabs: Team, Standings (tap a team to open its card), Leagues (create or join with an invite code), Races (race calendar and results), Profile (account, language, notifications; account deletion under Profile → My account → Delete account).

External services: Supabase (database, authentication, file storage for team/league photos), Sign in with Apple, Google Sign-In, Brevo (sign-in emails), Apple Push Notification service via Expo (optional race notifications), Sentry (crash reports). Race results are public data from the FIS (International Ski Federation) website, imported automatically.

Regional differences: none. The app works the same in all regions; the interface is available in Italian, English, German, French, Slovenian and Ladin.

Protected material / regulated industry: not applicable. The app shows athletes' names, nationalities and public race results (factual sports data); it uses no athlete photos, no FIS logos or trademarks, and no betting or gambling.

In-App Purchase: none. The app is completely free.

User-generated content (Guideline 1.2): the only user content is team and league names and photos. Any player can report a name or photo from the team card ("Report name or photo"), and can block a player ("Block this player"), which immediately replaces that player's team name and photo, and those of the leagues they created, with neutral ones for the person who blocked; reporting stays available. Blocking also reports that team to the developer automatically. Reports and blocks reach the developer in an admin panel, with a push notification, where offensive names are replaced with neutral ones and photos are removed. Contact: the support link on the App Store page and the in-app feedback form.`;

if (REVIEW_NOTES.length > 4000) throw new Error(`Review notes too long: ${REVIEW_NOTES.length} characters`);
