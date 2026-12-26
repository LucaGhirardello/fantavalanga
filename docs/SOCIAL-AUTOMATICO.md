# Pubblicazione automatica su Instagram

Dal 25/12/2026 l'azione «Social kit» può pubblicare da sola su Instagram i contenuti che prepara:

- **Anteprima di una giornata**: pubblicata la sera prima della chiusura della formazione (dalle 36 ore prima; l'azione gira alle 7:23, 14:53 e 21:10, avviata dal timer di Supabase; gli orari di GitHub arrivano anche ore dopo e restano di riserva).
- **Risultati di un giorno di gare**: pubblicati appena pronti (entro 30 ore, mai per gare più vecchie di ieri).

Ogni contenuto si pubblica una volta sola: dopo la pubblicazione nella sua cartella sul ramo `social-kit` compare `pubblicato.json`.
Regole nel codice: `src/social/publish.ts` (con test). Script: `scripts/social-publish.ts`.

Usa l'API ufficiale di Meta, [Instagram API with Unified Login](https://developers.facebook.com/documentation/instagram-platform/content-publishing) (l'unica offerta alle app nuove da fine ottobre 2026): serve un account Instagram professionale collegato a un portfolio business di Meta (gratis), l'immagine va su un indirizzo pubblico (il ramo `social-kit` del repository, che è pubblico) e solo in JPEG (lo script crea `post.jpg`).

## Da fare una volta (Luca)

1. **Account professionale** (fatto il 25/12/2026): @fantavalanga è *Creator*, categoria «Editore di giochi».
2. **App su Meta for Developers** (fatta il 25/12/2026): «FantaValanga», caso d'uso *Gestisci i messaggi e i contenuti su Instagram*. Resta non pubblicata: per il proprio account non serve la revisione di Meta.
3. **Portfolio business**: nell'app, *Casi d'uso → Personalizza → API setup with Unified login* → collega il portfolio «FantaValanga».
4. **Token**: nella stessa pagina crea una configurazione con token *System user*, scadenza *Mai*, account @fantavalanga, permessi `instagram_basic` e `instagram_content_publish`; poi genera il token e copialo: **non incollarlo in chat**.
5. **Salvare il token**: https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions → *New repository secret* → nome `INSTAGRAM_TOKEN`, valore il token.
6. **Accendere la pubblicazione**: https://github.com/LucaGhirardello/fantavalanga/settings/variables/actions → *New repository variable* → nome `INSTAGRAM_PUBLISH`, valore `on`. Per spegnere: cambia in `off`.

Il token non scade, quindi non serve rinnovarlo. A ogni giro l'azione controlla che funzioni e che arrivi a @fantavalanga: se no, fallisce e GitHub avvisa.

Prova senza rischi: con il token salvato ma `INSTAGRAM_PUBLISH` diverso da `on`, il log dell'azione dice cosa pubblicherebbe, senza pubblicare.

## TikTok

L'API ufficiale di TikTok (Content Posting API) pubblica solo in modalità **privata** finché l'app non supera una revisione di TikTok ([documentazione](https://developers.tiktok.com/docs/en/content-posting-api-get-started)). Per ora: account FantaValanga aperto da Luca, post programmati da TikTok Studio (fino a 10 giorni prima).
