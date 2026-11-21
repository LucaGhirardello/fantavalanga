# Email di accesso per la lega pilota

Preparato il 05/11/2026. Le offerte dei servizi cambiano spesso: i numeri qui sotto sono da ricontrollare sui siti ufficiali prima di decidere.

## Il problema

Oggi le email con il link di accesso le manda il servizio incluso in Supabase. Per una lega di 30-50 amici non basta:
- manda pochissime email l'ora (circa 2 l'ora sul piano gratuito);
- arrivano solo agli indirizzi del team del progetto (cioè a Luca), non agli amici;
- non si può cambiare il testo, quindi niente codice a 6 cifre (serve per entrare dall'app Expo Go sul telefono, dove il link non funziona).

La soluzione è collegare a Supabase un servizio email esterno ("SMTP personalizzato"), disponibile anche sul piano gratuito di Supabase.

## La decisione da prendere: serve un dominio?

Un dominio è un indirizzo come `fantavalanga.com`. Serve perché le email arrivino in posta in arrivo e non nello spam: il servizio email "firma" le email a nome del dominio.

**Opzione consigliata: comprare un dominio (costo, circa 10-15 € l'anno) e usare Resend (gratuito).**
- Resend gratuito: indicativamente 3.000 email al mese, 100 al giorno, più che sufficienti per la lega pilota.
- Le email partono da un indirizzo come `accesso@fantavalanga.com`, con buona probabilità di arrivare in posta in arrivo.
- Il dominio servirà comunque in futuro (sito, app negli store, eventuale indirizzo dell'app web al posto di fantavalanga.expo.app).

**Alternativa senza spendere: Brevo gratuito (300 email al giorno) senza dominio.**
- Si può partire subito, ma senza un dominio verificato Brevo cambia l'indirizzo del mittente e le email rischiano di finire nello spam (o di essere rifiutate da Gmail). Sconsigliato per la lega pilota.

## Passi (con dominio + Resend)

Li fa Luca (servono i suoi account e un pagamento); Claude guida passo passo.

1. **Comprare il dominio** da un registrar (es. Cloudflare, Aruba, Register.it, OVH). Va bene il più economico.
2. **Creare un account su resend.com** e aggiungere il dominio ("Domains" → "Add domain"). Resend mostra 3-4 righe "DNS" da copiare nelle impostazioni del dominio sul sito del registrar. Dopo qualche minuto il dominio risulta "Verified".
3. **Creare una chiave API** su Resend ("API Keys" → "Create"), con permesso solo di invio. Non va scritta nel codice né in chat: si incolla solo su Supabase.
4. **Su Supabase**: Authentication → Emails → SMTP Settings → abilitare "Custom SMTP":
   - Sender email: `accesso@<dominio>`; Sender name: `FantaValanga`
   - Host: `smtp.resend.com`; Port: `465`; Username: `resend`; Password: la chiave API di Resend.
5. **Su Supabase**: Authentication → Rate Limits → "Emails sent": alzare il limite (es. 60 l'ora), altrimenti Supabase stesso blocca gli invii.
6. **Testo dell'email** (Authentication → Emails → Templates → "Magic Link"): Claude prepara un testo in italiano con il link e il codice a 6 cifre (`{{ .Token }}`), da incollare.
7. **Avvisare Claude**: attiva nell'app il campo per il codice a 6 cifre (è già pronto, nascosto) e si prova l'accesso con un indirizzo di un amico.

## Fonti consultate (da ricontrollare)

- Supabase SMTP personalizzato e limiti del servizio incluso: [rapidevelopers.com](https://www.rapidevelopers.com/supabase-tutorial/how-to-change-smtp-settings-in-supabase), [docs.sequenzy.com](https://docs.sequenzy.com/guides/supabase-custom-smtp), [dev.to](https://dev.to/yeagoo/a-practical-guide-to-supabase-setting-up-a-database-auth-and-integrating-resend-obe)
- Brevo gratuito e invio senza dominio: [brevo.com](https://www.brevo.com/free-smtp-server), [captaindns.com](https://www.captaindns.com/en/blog/brevo-transactional-email-technical-guide), [agentpedia.codes](https://agentpedia.codes/blog/free-custom-domain-email-cloudflare-brevo-gmail)
- Sui siti ufficiali di Resend e Supabase vanno verificati limiti e prezzi attuali.
