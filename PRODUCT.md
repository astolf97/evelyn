# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Un solo utente: Astolf, titolare di Astolf Networks, che gestisce un gateway SMS (clienti wholesale via SMPP/API, SIM dentro telefoni Android con l'app Duck, vendor SMPP, il servizio di test QuackSend). Evelyn è il suo assistente personale: nessun altro apre l'app. Gli owner dei telefoni hanno una loro Evelyn nel bot Telegram, che non è questa app.

## Product Purpose

Evelyn è l'assistente vocale e la plancia del gateway. Serve a sapere com'è il sistema senza aprire il pannello e ad agire con una frase: traffico di oggi, consegne, coda per paese, SIM e telefoni, servizi, la squadra di agenti e cosa sta facendo. Successo: Astolf capisce in un colpo d'occhio se va tutto bene, chiede a voce o per scritto e fa eseguire le azioni (quelle importanti con conferma), lavorando più veloce che dal pannello.

## Positioning

Il cervello di Evelyn sta sul gateway (la stessa Evelyn di Telegram) e lavora sui dati veri con i suoi strumenti; attorno a lei una squadra di sei agenti con nomi propri (Nando, Sandokan, Rubber, Jackie, Bob, Leonardo) fa giri di controllo e missioni. L'app mostra la telemetria vera del gateway e quello che Evelyn e la squadra stanno facendo, mai dati inventati.

## Operating Context

- Telefono in mano: controlli veloci, domande scritte o a voce, anche in giro.
- A voce senza mani: in macchina o mentre fa altro; Evelyn si sveglia col suo nome, risponde a voce, resta in ascolto per la replica, si interrompe se Astolf parla.
- PC alla scrivania: la plancia aperta su uno schermo come cruscotto sempre acceso.
- App web statica installata come PWA (repository astolf97/evelyn, pubblicata su GitHub Pages); parla col gateway tramite i webhook `/webhooks/evelyn/*` con la chiave nell'intestazione `X-Evelyn-Key`; la plancia chiede la telemetria (`agente/hud`) ogni 12 s solo quando è aperta e visibile. Notifiche push dalla guardia del gateway.
- Orari sempre in UTC.

## Capabilities and Constraints

- Due viste: plancia (reattore animato, sottotitoli, pannelli) e conversazione; un pulsante passa dall'una all'altra.
- Voce: riconoscimento (Google nel browser o Whisper sul gateway), risposte parlate (voce del dispositivo, Piper nel browser, ElevenLabs), ascolto del nome, interruzione.
- Azioni: le piccole (test o pausa di una SIM) le fa da sola, le altre le propone con «Esegui» / «No».
- Ogni risposta del cervello passa da Claude sul gateway e ha un costo per chiamata; domande frequenti hanno risposte immediate senza Claude.
- Senza l'azione `hud` del gateway (gateway vecchio o spento) resta solo la conversazione.
- Animazioni ferme quando la pagina non è visibile o la plancia è fuori schermo; con «riduci animazioni» niente movimento spaziale e valori subito giusti.
- Telefono principale Android; su iPhone l'inclinazione col giroscopio richiede un permesso che l'app oggi non chiede.
- Interfaccia in italiano (la lingua della voce si sceglie nelle impostazioni).

## Brand Commitments

- Nome: Evelyn (configurabile nelle impostazioni), personalità femminile.
- Riferimento vincolante: stile Jarvis (Iron Man): plancia viva, ologramma, voce. Scelto da Astolf.
- Voce delle risposte: breve e diretta, prima i numeri che contano, dettagli solo se chiesti. Scelto da Astolf.
- La squadra di sei agenti con i loro nomi fa parte dell'identità.

## Evidence on Hand

- Telemetria vera dal gateway: registro al minuto dell'agente della velocità (SMS partiti, coda per paese, SIM attive, carico), quadro delle cose da guardare, riepiloghi orari, Queues → Destinations, rapporti e missioni della squadra, attività recente.
- Nessun testimonial, cliente o cifra di marketing: l'app non ne mostra e non va inventato nulla. Le risposte finte esistono solo negli script di prova.

## Product Principles

1. Dati veri o niente: ogni numero e ogni animazione corrisponde a un dato del gateway (gli SMS che partono al ritmo vero, i raggi verso gli strumenti che Evelyn ha usato davvero).
2. Un colpo d'occhio prima di una domanda: la plancia dice se va tutto bene senza leggere.
3. Breve e diretta: prima i numeri, poi i dettagli se chiesti.
4. La voce è un modo principale: tutto deve funzionare anche senza guardare lo schermo.
5. Viva ma leggera: spettacolare come Jarvis, mai a scapito di fluidità e batteria.

## Accessibility & Inclusion

Utente unico, nessuno standard formale richiesto. Si rispettano «riduci animazioni» (valori subito giusti, reattore fermo, stato leggibile da colori e sottotitoli) e lo stato si capisce sempre anche dal testo, non solo dal colore.
