Ciao. Devi aiutarmi a collegare un servizio email (Brevo, gratuito) alla mia app FantaValanga, così le email di accesso non hanno più il limite di 2 all'ora. Lavoro dal browser, sono già entrato su Cloudflare, Supabase e GitHub. Lavora un passo alla volta e alla fine di ognuno dimmi in una riga cosa hai fatto.

Regole:
- Non scrivere chiavi o password nella chat: copiale solo da una pagina all'altra.
- Quando servono la mia password, una verifica via email/SMS o un pagamento, fermati e lascia fare a me. Brevo è gratuito: se chiede una carta o un piano a pagamento, fermati.
- Prima di ogni passo controlla se è già fatto: in quel caso non rifarlo, dimmelo e vai avanti.
- Su Supabase lavora solo nel progetto «fantavalanga» (NON «fantavalanga-carico»). Non cambiare niente che non sia scritto qui. Non cancellare record DNS esistenti.
- Se qualcosa non corrisponde a quello che descrivo, fermati e chiedimi.

PASSO 1 – Account Brevo
Apri https://www.brevo.com e crea un account gratuito (piano Free) con la mia email; la conferma dell'email e i dati personali li faccio io quando te lo chiedo.

PASSO 2 – Dominio fantavalanga.com su Brevo
Menu del profilo (in alto a destra) → Senders, Domains & Dedicated IPs → scheda Domains → Add a domain → fantavalanga.com.
- Se Brevo propone di configurare il dominio in automatico su Cloudflare, accetta (l'accesso a Cloudflare lo confermo io).
- Altrimenti copia in Cloudflare i record che Brevo mostra (https://dash.cloudflare.com → fantavalanga.com → DNS → Records → Add record), esattamente come li mostra: di solito un TXT «brevo-code:…», due CNAME brevo1._domainkey e brevo2._domainkey (con la nuvoletta GRIGIA, «DNS only»), un TXT _dmarc. Se chiede un SPF e ne esiste già uno sulla radice, aggiungi «include:spf.brevo.com» dentro quello esistente invece di crearne un secondo.
- Torna su Brevo e premi Authenticate. Se dopo qualche minuto non è ancora «Authenticated», dimmelo e vai avanti col passo 3.

PASSO 3 – Mittente
Scheda Senders → Add a sender: nome FantaValanga, email noreply@fantavalanga.com.

PASSO 4 – Chiave SMTP
Menu del profilo → SMTP & API → scheda SMTP → Generate a new SMTP key (nome «Supabase»). Non scrivermi la chiave: tienila pronta da incollare nel passo 5 insieme al «Login» SMTP mostrato nella stessa pagina (tipo xxxx@smtp-brevo.com).

PASSO 5 – Supabase
Apri https://supabase.com/dashboard → progetto fantavalanga.
1. Authentication → Emails → SMTP Settings → attiva Enable custom SMTP:
   Sender email noreply@fantavalanga.com · Sender name FantaValanga · Host smtp-relay.brevo.com · Port 587 · Username = il Login SMTP di Brevo · Password = la chiave SMTP. Salva.
2. Authentication → Rate Limits → «Rate limit for sending emails» → 300 → Salva.
3. Authentication → Emails → Templates:
   - Magic Link: oggetto «Il tuo link per entrare in FantaValanga»; nel testo incolla tutto il contenuto di https://github.com/LucaGhirardello/fantavalanga/blob/main/supabase/templates/magic_link.html (apri il file, premi «Raw» e copia tutto). Salva.
   - Confirm signup: oggetto «Benvenuto su FantaValanga»; nel testo incolla tutto il contenuto di https://github.com/LucaGhirardello/fantavalanga/blob/main/supabase/templates/confirmation.html (Raw). Salva.

PASSO 6 – Prova
Dimmi quando hai finito: la prova la faccio io con Claude Code, che riaccende l'accesso via email nell'app.

Alla fine riassumimi: dominio autenticato sì/no, mittente creato, SMTP salvato, limite a 300, template salvati, eventuali passi saltati e perché.
