# Quanti utenti regge FantaValanga (piani gratuiti)

Controllo fatto il 21/11/2026 su richiesta di Luca («occhio che non ci sia qualcosa che non regge tanti utenti o tante notifiche»). Il test di carico vero (L5, entro il 3/12, su un progetto Supabase di prova) misurerà i numeri; qui ci sono i limiti noti e cosa è stato sistemato.

## Sistemato il 21/11
| Problema con migliaia di utenti | Cosa succedeva | Ora |
|---|---|---|
| Ricalcolo dei punti | Ogni squadra veniva confrontata con le formazioni di tutte le squadre: con 5.000 squadre, miliardi di operazioni a ogni import | Dati raggruppati per squadra: 5.000 squadre × 20 giornate in meno di 5 secondi (c'è un test) |
| Scritture dei punti | A ogni import (ogni 5 minuti durante le gare) si cancellavano e riscrivevano tutti i punti | Si scrive solo ciò che è cambiato; durante le gare si ricalcolano solo le giornate recenti, tutta la stagione alle 4 di notte |
| Richieste con migliaia di id | Liste lunghissime nell'indirizzo della richiesta, che oltre qualche migliaio di squadre falliscono | Letture per stagione, a pagine da 1.000 righe |
| Notifiche: lettura dei dispositivi | Supabase restituisce al massimo 1.000 righe: oltre 1.000 dispositivi gli altri non ricevevano nulla, senza errori | Lettura a pagine: tutti i dispositivi |
| Notifiche: invio | Una alla volta: con 5.000 utenti circa mezz'ora, «si chiude tra un'ora» poteva arrivare tardi | 25 browser alla volta, telefoni a blocchi di 100: pochi minuti |
| Classifica generale | Ogni apertura scaricava tutte le squadre (con 5.000 squadre e 1.000 aperture al minuto, centinaia di MB al minuto: il traffico gratuito di un mese finito in poche ore) | Prime 100 squadre + la tua; nella scheda Squadra solo la tua riga. Super Lega: prime 100 leghe |

## Limiti dei servizi gratuiti
| Servizio | Limite gratuito | Per noi |
|---|---|---|
| **Notifiche nel browser** (web push, sistema nostro) | Nessun limite di numero: le consegnano gratis Google, Apple e Mozilla | OK anche con decine di migliaia di utenti. OneSignal non serve |
| **Notifiche sulle app** (Expo) | Gratis, nessun tetto mensile; fino a 600 notifiche al secondo | OK. Android richiede la chiave Firebase (gratis) |
| **Supabase Free** – utenti | 50.000 utenti attivi al mese | OK |
| **Supabase Free** – database | 500 MB | Una squadra con tutta la stagione occupa pochi KB: 5.000 squadre ≈ 30–50 MB. Da misurare in L5 |
| **Supabase Free** – traffico in uscita | 5 GB al mese | **Il limite più a rischio.** Classifiche già ridotte; L5 misura quanto consuma un utente |
| **Supabase Free** – foto (Storage) | 1 GB | Foto squadra ≈ 50–100 KB: circa 10.000 foto |
| **Email di accesso** – Brevo Free | **300 email al giorno** (va bene a Luca, 21/11) | **Collo di bottiglia del giorno del lancio:** oltre 300 iscrizioni via email in un giorno, gli altri aspettano il giorno dopo. Per questo: Google e Apple in evidenza (non usano email), sessione lunga, codice a 6 cifre. Se serve di più: piano Brevo a pagamento (da decidere con Luca) |
| **GitHub Actions** (repository privato) | 2.000 minuti al mese | Dal 1° al 21/11: circa 790 minuti (import FIS 430, pubblicazione del sito 270). A dicembre, con più gare e import ogni 5 minuti, ci si avvicina ai 2.000. Se si superano, gli import si fermano fino al mese dopo. Dal 21/11 l'import FIS gira ogni 10 minuti durante le gare (prima 5) e ogni 3 ore nei giorni senza gare né blocchi vicini: stima per dicembre 1.400–1.700 minuti. Il repository resta privato (deciso con Luca: copie del database e registri delle Action contengono dati degli utenti) |
| **Sito** – Cloudflare Pages (L2) | Richieste illimitate per le pagine statiche | OK. EAS Hosting (oggi) ha limiti di traffico: per questo si passa a Cloudflare |
| **Build delle app** – EAS Free | 15 build iPhone + 15 Android al mese | OK se non si sprecano |
