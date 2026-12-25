# Pubblicazione automatica su Instagram

Dal 25/12/2026 l'azione «Social kit» può pubblicare da sola su Instagram i contenuti che prepara:

- **Anteprima di una giornata**: pubblicata la sera prima della chiusura della formazione (dalle 36 ore prima; l'azione gira alle 7:23, 14:53 e 21:53).
- **Risultati di un giorno di gare**: pubblicati appena pronti (entro 30 ore, mai per gare più vecchie di ieri).

Ogni contenuto si pubblica una volta sola: dopo la pubblicazione nella sua cartella sul ramo `social-kit` compare `pubblicato.json`.
Regole nel codice: `src/social/publish.ts` (con test). Script: `scripts/social-publish.ts`.

Usa l'API ufficiale di Meta, [Instagram API with Instagram Login](https://developers.facebook.com/docs/instagram-platform/content-publishing/): serve un account Instagram professionale, l'immagine va su un indirizzo pubblico (il ramo `social-kit` del repository, che è pubblico) e solo in JPEG (lo script crea `post.jpg`).

## Da fare una volta (Luca)

1. **Account professionale**: app Instagram, profilo @fantavalanga → ☰ → *Tipo di account e strumenti* → *Passa a un account professionale* → *Creator* (categoria «Gioco»). Gratis.
2. **App su Meta for Developers**: entra su https://developers.facebook.com/apps con il tuo Facebook → *Crea app* → caso d'uso *Gestisci messaggi e contenuti su Instagram* → nome «FantaValanga». L'app resta in modalità sviluppo: per pubblicare sul proprio account non serve la revisione di Meta.
3. **Collegare @fantavalanga**: nell'app, *Casi d'uso → Instagram → Configurazione API con login di Instagram* → *Genera token di accesso* → *Aggiungi account* → entra con @fantavalanga e accetta. Copia il token (una riga lunga): **non incollarlo in chat**.
4. **Salvare il token**: https://github.com/LucaGhirardello/fantavalanga/settings/secrets/actions → *New repository secret* → nome `INSTAGRAM_TOKEN`, valore il token.
5. **Accendere la pubblicazione**: https://github.com/LucaGhirardello/fantavalanga/settings/variables/actions → *New repository variable* → nome `INSTAGRAM_PUBLISH`, valore `on`. Per spegnere: cambia in `off`.
6. **(Consigliato) Rinnovo automatico del token**, che altrimenti scade dopo 60 giorni: https://github.com/settings/personal-access-tokens/new → solo il repository fantavalanga → permesso *Secrets: Read and write* → scadenza 1 anno → salvalo come secret `GH_SECRETS_TOKEN` (come al punto 4). Ogni lunedì mattina l'azione rinnova il token Instagram.

Prova senza rischi: con il token salvato ma `INSTAGRAM_PUBLISH` diverso da `on`, il log dell'azione dice cosa pubblicherebbe, senza pubblicare.

## TikTok

L'API ufficiale di TikTok (Content Posting API) pubblica solo in modalità **privata** finché l'app non supera una revisione di TikTok ([documentazione](https://developers.tiktok.com/docs/en/content-posting-api-get-started)). Per ora: account FantaValanga aperto da Luca, post programmati da TikTok Studio (fino a 10 giorni prima).
