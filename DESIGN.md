---
name: Evelyn
description: Assistente vocale e plancia del gateway SMS di Astolf Networks, in stile ologramma di Jarvis
colors:
  accent-cyan: "#6fd3ff"
  on-accent: "#04121c"
  signal-mint: "#8ef0c1"
  signal-amber: "#f2b35b"
  signal-red: "#ff7a85"
  signal-blue: "#6b8cff"
  void: "#05080d"
  deep-night: "#0a1119"
  panel: "#0f1822"
  panel-raised: "#121d29"
  panel-solid: "#0f1d2e"
  text: "#eaf2f9"
  text-dim: "#8fa4b8"
  text-faint: "#5f7489"
  line: "rgba(150,190,230,.13)"
  line-strong: "rgba(150,190,230,.22)"
  holo-sheen: "rgba(200,235,255,.08)"
typography:
  hero:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "2.8rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "tnum"
  target:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.05
    fontFeature: "tnum"
  display:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: "tnum"
  display-sm:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.05
    fontFeature: "tnum"
  title:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "1.12rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "0.06em"
  label:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 600
    letterSpacing: "0.16em"
  micro:
    fontFamily: "Chakra Petch, Segoe UI, system-ui, sans-serif"
    fontSize: "0.62rem"
    fontWeight: 600
    letterSpacing: "0.18em"
  body:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 400
    lineHeight: 1.38
  caption:
    fontFamily: "IBM Plex Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.38
rounded:
  xs: "2px"
  tag: "6px"
  sm: "10px"
  md: "12px"
  lg: "14px"
  xl: "18px"
  dialog: "22px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "14px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.accent-cyan}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "44px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.text-dim}"
    rounded: "{rounded.md}"
    size: "40px"
  button-send:
    backgroundColor: "{colors.accent-cyan}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    size: "42px"
  chip-action:
    backgroundColor: "transparent"
    textColor: "{colors.accent-cyan}"
    rounded: "{rounded.pill}"
    padding: "7px 13px"
  chip-quick:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "7px 13px"
  input-bar:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "5px"
  hud-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
    padding: "12px 14px 14px"
  proposal-card:
    backgroundColor: "{colors.deep-night}"
    textColor: "{colors.text}"
    rounded: "{rounded.xl}"
    padding: "12px 14px"
---

# Design System: Evelyn

## Overview

**Creative North Star: "Ologramma di Jarvis"**

Luce proiettata nel buio. Lo sfondo è quasi nero e tutto quello che conta è luce: anelli, bagliori, numeri che galleggiano davanti al reattore. Il riferimento a Jarvis di Iron Man è esplicito e voluto: la plancia deve sembrare un ologramma vivo che mostra il battito del gateway, non un cruscotto di grafici.

Il cuore è il reattore: la sfera neurale di Evelyn al centro, attorno a lei gli anelli dei dati veri (SMS al minuto, consegne, paesi, squadra). Tutto il resto, cioè pannelli, conversazione e controlli, è quieto e preciso: vetro scuro, linee sottili, testo pulito, così la luce del reattore resta il punto focale. La densità è da strumento: tanti numeri, ma ognuno al suo posto e leggibile a colpo d'occhio.

Il movimento è il materiale principale e racconta sempre un fatto vero: l'onda parte quando arrivano dati nuovi, gli SMS volano verso il paese al ritmo vero, i raggi partono verso i dati che Evelyn ha consultato. Niente animazione senza un dato dietro.

**Key Characteristics:**
- Sfondo quasi nero con un'aurora tenue del colore d'accento e righe olografiche appena visibili.
- Un solo colore d'accento scelto dall'utente (azzurro di predefinito), più quattro colori di segnale con un significato fisso.
- Numeri in Chakra Petch, prosa in IBM Plex Sans.
- Profondità fatta di luce (bagliori, inclinazione 3D del reattore), non di ombre portate.
- Pannelli con due angoli a squadra luminosi, come cornici di un visore.

## Colors

Notte profonda e luce fredda: il colore esiste solo dove c'è un segnale.

### Primary
- **Azzurro reattore** (#6fd3ff): l'accento. Anelli del reattore, barre del traffico, raggi, cornici, pulsante principale, bordo delle risposte di Evelyn. L'utente può sceglierne un altro nelle impostazioni (viola #bd93ff, verde, ambra, rosa #ff8fab): tutto ciò che usa l'accento segue la scelta.
- **Inchiostro sull'accento** (#04121c): testo sopra l'azzurro pieno (pulsanti, invio).

### Secondary
- **Verde conferma** (#8ef0c1): va tutto bene, servizio attivo, consegna alta, ascolto in corso.
- **Ambra attenzione** (#f2b35b): da guardare, coda lenta, consegne sotto il 70%; è anche il colore di Evelyn che pensa.

### Tertiary
- **Rosso allarme** (#ff7a85): problema vero, falliti oltre il 5% di un minuto, servizio fermo, cosa urgente.
- **Blu risveglio** (#6b8cff): in ascolto del nome, missione in corso nell'attività.

### Neutral
- **Vuoto** (#05080d): sfondo di base della pagina.
- **Notte profonda** (#0a1119): seconda tinta dello sfondo, superfici delle schede di conferma.
- **Pannello** (#0f1822) e **Pannello rialzato** (#121d29): superfici dei pannelli e della barra di scrittura.
- **Pannello pieno** (#0f1d2e): avvisi a comparsa.
- **Testo** (#eaf2f9), **Testo attenuato** (#8fa4b8), **Testo debole** (#5f7489): tre livelli di testo, dal valore alla didascalia.
- **Linea** (rgba(150,190,230,.13)) e **Linea forte** (rgba(150,190,230,.22)): bordi dei pannelli e divisori.

### Named Rules
**The Signal Rule.** Verde, ambra e rosso significano sempre stato (bene, da guardare, problema) e non si usano mai per decorare. Un dato è rosso solo se è un problema vero (falliti di un minuto dal 5%, servizio fermo, urgente).

**The Chosen Accent Rule.** L'accento è uno solo ed è una scelta dell'utente: non si scrive mai l'azzurro a mano in un componente, si usa la variabile dell'accento.

## Typography

**Display Font:** Chakra Petch (con Segoe UI, system-ui)
**Body Font:** IBM Plex Sans (con Segoe UI, system-ui, Roboto)

**Character:** Chakra Petch ha gli angoli tagliati da strumento di bordo e porta numeri, nomi ed etichette; IBM Plex Sans è chiaro e calmo e porta le frasi di Evelyn e tutto il testo da leggere.

### Hierarchy
- **Hero** (600, 2.8rem, 1): solo il totale della coda in cima alla modalità coda da PC.
- **Target** (600, 2rem, 1.05): il numero al centro di un bersaglio della coda (1.4rem nei bersagli sotto i 168px).
- **Display** (600, 1.4rem, 1.1): numeri principali dei pannelli, cifre tabellari a rulli.
- **Display piccolo** (600, 1.25rem, 1.05): numeri degli angoli del reattore e dei pannelli sotto i 400px.
- **Title** (600, 1.12rem, 1.1, spaziatura .06em): nome di Evelyn nell'intestazione, titoli delle finestre.
- **Label** (600, .7rem, spaziatura .16em, maiuscolo): intestazioni dei pannelli, nomi degli strumenti usati.
- **Micro** (600, .62rem, spaziatura .18em, maiuscolo): etichette degli angoli del reattore («SMS / MIN», «IN CODA»).
- **Body** (400, 1rem, 1.55): risposte di Evelyn, sottotitoli sotto il reattore (1.02rem), conversazione.
- **Small** (400, .86rem, 1.38): elenchi dei pannelli (da guardare, nomi della squadra), testo del verdetto.
- **Caption** (400, .8rem, 1.38): righe di attività, sintesi della squadra, dettagli sotto i numeri.

**The Short Scale Rule.** Nella plancia esistono solo queste dimensioni: otto per tutto (.62, .7, .8, .86, 1, 1.12, 1.25, 1.4rem) più due riservate alla modalità coda da PC (2 e 2.8rem). Una dimensione nuova si aggiunge qui prima di usarla.

### Named Rules
**The Numbers Speak Petch Rule.** Ogni numero di telemetria è in Chakra Petch con cifre tabellari e cambia scorrendo a rulli; la prosa non usa mai Chakra Petch.

**Bandiere:** le emoji delle bandiere usano il font Twemoji Country Flags servito dall'app (solo le bandiere, unicode-range), perché Windows non le ha e mostrerebbe due lettere.

## Layout

Una colonna sul telefono, tre colonne sul PC.

- **Telefono e tablet (sotto 1100px):** una schermata sola, senza scorrere: intestazione, reattore quadrato (larghezza min(100%, 520px, 100dvh − 330px)), verdetto, sottotitoli (al massimo tre righe), domande rapide e barra di scrittura. I pannelli non stanno sotto: si aprono in primo piano. Margini laterali 12px.
- **PC da 1100px:** griglia a tre colonne (300-360px | resto | 300-360px): a sinistra oggi, flotta (ciambella e stati), paesi (tre numeri: in attesa, capacità al minuto, SIM pronte), sistema e attività; al centro la squadra a pallini, sotto il reattore centrato in altezza, il verdetto e la legenda; a destra solo la chat, con in fondo le domande rapide e la barra di scrittura. «Da guardare» è la campanella in alto a destra. Da PC l'intestazione con «Evelyn · Pronto» non si mostra: restano solo le icone in alto a destra, sopra la chat, e colonne e squadra partono dall'alto. Le colonne laterali arrivano fino al bordo in basso e non scorrono mai (Attività prende lo spazio che resta e sparisce sotto gli 800px di altezza); scorre solo la chat, con la barra sottile d'accento; se hai scorso in su per rileggere, un messaggio nuovo non ti riporta giù ma mostra «Nuovi messaggi». Nessuna barra di scorrimento orizzontale.
- **Modalità coda da PC:** il centro prende tutta l'altezza (testata col totale, reattore 46vh fino a 470px, verdetto, sottotitoli a altezza fissa) e i bersagli stanno in due colonne ad arco ai lati; le colonne laterali si stringono (190-220px), si piegano di 16°, scendono al 28% e si riaccendono al passaggio; sotto i 1360px spariscono.
- **Vista conversazione:** colonna centrale fino a 820px con la sfera piccola (52px) nell'intestazione.
- Rispetto delle aree sicure del telefono (env(safe-area-inset-*)).

## Elevation & Depth

La profondità è luce, non ombra. Le superfici sono vetro scuro su nero, separate da bordi sottili e da un gradiente verticale appena più chiaro in alto. Gli elementi luminosi (barre, nodi, raggi, punti di stato) hanno un bagliore del loro colore: in questo mondo il bagliore è il materiale, non un abbellimento. Il reattore ha una vera profondità: si inclina in 3D seguendo il telefono o il mouse (fino a ±9°) e gli angoli con i numeri galleggiano davanti (translateZ 44px), la sfera a metà (22px).

Sopra il reattore c'è un **riflesso olografico** (rgba(200,235,255,.08)) che si sposta con l'inclinazione, e righe olografiche ferme a passo di 4px.

### Shadow Vocabulary
- **Bagliore di stato** (`box-shadow: 0 0 8px <colore di segnale>`): punti di stato, servizi attivi.
- **Bagliore d'accento** (`box-shadow: 0 0 22px -4px <accento>`): sfera piccola mentre Evelyn ascolta o pensa.
- **Finestra** (`box-shadow: 0 30px 80px -20px rgba(0,0,0,.85)`): finestre delle impostazioni e dei dati, l'unica ombra portata.

### Named Rules
**The Light Not Shadow Rule.** Niente ombre portate su pannelli o pulsanti: la gerarchia si fa con la luce (bagliore, accento) e con il colore della superficie. L'unica ombra è quella delle finestre sopra la pagina.

## Shapes

Angoli morbidi per i contenitori sul telefono, angoli quasi vivi (2px) con quattro parentesi da PC, cerchi per tutto ciò che è vivo. Barre dei grafici con la cima a 2px, evidenziazioni del testo a 6px. Pannelli a 14px con due angoli a squadra luminosi (in alto a sinistra e in basso a destra, 12px, linea d'accento), schede a 18px, finestre a 22px, pulsanti-icona e campi a 12px, pillole (999px) per domande rapide, chip e barra di scrittura. Nel reattore e negli avatar tutto è cerchio o arco: anelli, nodi dei paesi, ciambella della flotta, pallini delle SIM. Gli angoli del reattore hanno parentesi a L come un mirino.

## Components

### Reattore (componente distintivo)
Il centro della plancia, disegnato su canvas: sfera neurale di Evelyn al centro (44% del riquadro); anello dei 60 minuti di SMS (barre radiali, il più recente in alto, scatta di uno quando arriva un minuto nuovo; punta rossa solo con falliti dal 5%); arco delle consegne di oggi su 270° con l'apertura in basso e la percentuale nell'apertura; paesi come nodi sull'arco alto (grandi quanto la coda; accento, ambra se si svuotano in oltre 2 ore, rosso se fermi) con sigla e numero in una riga su un fondo scuro verso l'esterno, così le scritte non si toccano; gli agenti non sono più nel reattore (stanno nella scheda Squadra); lampeggi dei paesi a turno (il raggio del radar non si disegna più); tacche esterne che girano. Stati: pensa = ambra, flussi dal bordo al centro e archi che scorrono; risposta = raggi verso i dati usati; allarme = archi rossi; voce = anello che vibra. Si ferma fuori schermo, a pagina nascosta e con «riduci animazioni».

### Flotta (pannello a sinistra)
Telefoni online in **Number** e una ciambella delle SIM per stato (un arco per stato, al centro le SIM pronte) con gli stati in due colonne. Solo colori di stato: pieno = manda o manderà (pronta accento, al limite di oggi ambra, in test blu), vuoto = non manda (senza rete anello rosso, ferma anello spento). Le SIM in sola ricezione e quelle dei telefoni spenti non contano. Le righe per operatore (un pallino per SIM, fino a 48, «senza operatore» per le SIM non riconosciute) stanno nel dettaglio del giro.

### Squadra a pallini (PC, sopra il reattore)
Una fila centrata di pallini di 38px, uno per agente, con l'iniziale, l'anello del colore del suo stato e il nome sotto; un anello d'accento gira se lavora a una missione. Un rapporto nuovo dall'ultima volta che l'hai guardato mette «+1» sul pallino, che pulsa piano; il pallino «si apre»: sotto la fila compare un riquadro con il nome, quando e cosa dice (9 s, 4 s al passaggio del mouse) con una punta verso il suo pallino. Un tocco chiede a Evelyn cosa dice e toglie il «+1». Nascosta in modalità coda.

### Da guardare (PC, campanella in alto a destra)
Una campanella tra i pulsanti dell'intestazione con il numero (rosso se c'è un urgente, ambra altrimenti); un urgente nuovo la fa oscillare. Toccandola si apre sotto l'elenco (fino a 8 righe col pallino del livello; «+N altre · vedi tutto» apre il primo piano); si chiude toccando fuori o con Esc.

### Giro dei dettagli (PC)
Con la plancia tranquilla (Evelyn a riposo, nessun tasto, tocco o messaggio da 30 s, niente primo piano, campanella aperta né modalità coda, nessun urgente nuovo nell'ultimo minuto) si apre UN dettaglio alla volta, a turno Oggi → Flotta → Paesi, e dopo la chiusura la plancia resta com'è almeno 60 s prima del successivo. Apertura: un impulso di luce corre dal bordo del reattore al pannello lasciando un filo (1,6px d'accento con bagliore, curva morbida) e il pannello si accende con la scansione; un contorno luminoso con le parentesi vola dal pannello al centro (720 ms) mentre il reattore e la squadra si spengono piano dietro (900 ms); la scheda si apre dalla linea di mezzo (560 ms) con una riflessione che la attraversa e i contenuti che entrano in cascata (dal basso, da sfocati). Resta 30 s (la barra in fondo si riempie; ferma e ambra con il mouse sopra), ogni ~5 s un impulso corre lungo il filo dal pannello alla scheda e una riflessione la attraversa. Chiusura: la scheda si richiude sulla linea di mezzo, il contorno torna nel pannello, il filo si ritira verso il reattore con l'impulso che torna indietro, il reattore si riaccende. Ogni scheda è un piccolo rapporto da leggere a colpo d'occhio, con un tono da conversazione ma con i numeri veri: in cima due o tre frasi (Body 1rem: «Oggi sono partiti 96.245 SMS, il 98% in più di ieri a quest'ora, e ne è arrivato il 71,9%…»), poi righe con il nome intero (mai tagliato), il valore a destra, una barra per confrontarle e il dettaglio scritto per esteso sotto; se la scheda non ci sta mostra meno righe invece di tagliare. Oggi: sei numeri (SMS partiti, arrivati, non arrivati, ricavi, costi, margine), «Clienti di oggi» per azienda (account sommati, nome senza forma legale: «Devotel UK»; account nel suggerimento) e «Dove sono andati» per paese con la bandiera. Flotta: frasi su telefoni e SIM, ciambella grande con gli stati, una riga per operatore con un pallino per SIM e il motivo delle ferme. Paesi: frasi su coda, capacità e il paese con più coda (tempo arrotondato: «circa 2 ore»), una riga per paese con bandiera, coda, SIM pronte, ritmo e quando si svuota. Tre puntini in alto dicono quale dei tre è; la X lo chiude per 5 minuti; qualsiasi tasto, tocco, messaggio o voce lo chiude subito. Interruttore nelle impostazioni.

### Legenda del reattore (PC)
Una riga sotto il verdetto con quattro segni disegnati come nel reattore: barra = SMS al minuto dell'ultima ora, barra rossa = minuto con oltre il 5% di falliti, arco = consegnati oggi, nodo = paese (grande quanto la coda; i punti sono gli SMS che partono). Non c'è nella modalità coda.

### Pannelli della plancia
- **PC (da 1100px):** niente riquadro: 2px, quattro parentesi d'accento agli angoli (14 × 1,5px), filo di luce in alto che sfuma, fondo appena accennato (rgba(14,28,44,.34) → rgba(8,15,24,.12)); il pannello inquadrato accende le parentesi.
- **Corner Style (telefono):** 14px con due angoli a squadra luminosi.
- **Background:** gradiente verticale da rgba(16,30,46,.62) a rgba(9,16,26,.42) sopra lo sfondo.
- **Border:** linea (rgba(150,190,230,.13)).
- **Internal Padding:** 12px 14px 14px.
- **Header:** etichetta in maiuscolo spaziato a sinistra, dettaglio attenuato a destra.
- **Feedback:** passaggio di luce verticale quando cambia il contenuto; all'apertura si accendono da sinistra con una linea di luce, uno dopo l'altro.

### Numeri a rulli
Ogni cifra scorre verticalmente fino al valore nuovo (1s, decelerazione morbida, da destra a sinistra con 40ms tra una cifra e l'altra) e il numero si illumina un attimo. Separatori e unità restano fermi.

### Buttons
- **Shape:** 12px per i pulsanti con testo e le icone, cerchio per l'invio.
- **Primary:** accento pieno con testo inchiostro, altezza 44px, peso 600.
- **Icona:** trasparente con bordo linea, 40px, icona attenuata che diventa testo al passaggio.
- **Hover / Focus:** bordo d'accento al passaggio, contorno d'accento di 2px al focus, leggera pressione (scale .92-.96) al tocco.

### Chips
- **Azione:** contorno d'accento, testo d'accento, pillola; al passaggio fondo d'accento tenue.
- **Domanda rapida:** fondo pannello, bordo linea, testo pieno.
- **Strumento usato:** sotto i sottotitoli, maiuscolo Chakra Petch con spunta verde, compaiono uno dopo l'altro.

### Inputs / Fields
- **Barra di scrittura:** pillola su pannello rialzato con bordo linea forte; dentro allegato, campo, microfono (colore dello stato) e invio pieno.
- **Focus:** il bordo diventa d'accento.
- **Campi nelle finestre:** fondo scuro rgba(5,11,19,.7), 12px, bordo d'accento al focus; interruttori a levetta al posto delle caselle.

### Primo piano
Quando si chiede qualcosa (o si tocca un angolo del reattore o il verdetto) si apre una sola vista in primo piano e tutto il resto si spegne: la plancia dietro si sfoca (7px), si scurisce e si allontana un poco. Il pannello nasce dal reattore (cerchio che si apre, 600 ms) con i due angoli a squadra luminosi, l'etichetta della vista, un titolo grande che si decodifica e il contenuto: per la coda una riga per paese con bandiera, nome, SMS in coda a rulli, percentuale sul totale e barra (ambra se la coda è lenta, rossa se è ferma), SIM pronte, ritmo e tempo per svuotarla; il paese nominato è in evidenza. In fondo i sottotitoli di Evelyn con gli strumenti usati. Le righe entrano una dopo l'altra (45 ms tra l'una e l'altra) solo all'apertura: gli aggiornamenti dei dati cambiano i valori senza rifare le entrate. Si chiude toccando fuori, con la X o con Esc; da sola dopo la risposta (25-90 s secondo la lunghezza) se non la si tocca.

### Modalità coda da PC («Bersagli in orbita»)
Quando la coda è su più paesi (almeno 2 sopra 300 SMS; esce sotto 2 paesi sopra 150) la plancia da PC cambia modo da sola, oppure quando si chiede la coda. In alto il totale in **Hero** con «SMS in coda», sotto paesi, SMS al minuto e ora di fine prevista in UTC; a destra «Vista intera» (la toglie per 20 minuti, anche con Esc). Il reattore si rimpicciolisce al centro e non disegna più i paesi: ogni paese (fino a 6, in ordine di coda: 1º a sinistra in alto, 2º a destra in alto…) è un **bersaglio** — anello a 100 tacche, arco della quota sul totale (accento, ambra se si svuota in oltre 2 ore, rosso se non parte niente), anello tratteggiato che fa un giro in 900/ritmo secondi (fermo se non parte niente), quattro parentesi del mirino, sigla, numero in **Target** e quota; sotto il nome del paese e tre letture (ritmo, fine tra, attesa max). Il diametro (84-236px) segue la radice della coda rispetto al più grande. Dal bordo del reattore a ogni bersaglio un fascio leggermente curvo tratteggiato che scorre, e un punto di luce per ogni SMS inviato verso quel paese; all'arrivo un trattino di luce sul bordo del bersaglio. Un'orbita tratteggiata passa per i bersagli. Entrata: i bersagli escono dal reattore (800 ms, 90 ms tra l'uno e l'altro), i fasci si allungano con la testa luminosa, poi il mirino si stringe e la didascalia si apre dal centro; uscita più rapida (260 ms). Il paese di cui parla Evelyn si ingrandisce (1,06), il mirino si stringe e il nome prende il colore. Un tocco su un bersaglio chiede la coda di quel paese. Solo da 1100px: sul telefono resta il primo piano.

**The Queue Takes The Stage Rule.** Da PC, quando la coda è il problema, la coda è la scena: i paesi diventano bersagli attorno a Evelyn e il resto arretra ai bordi, visibile ma spento. Non si apre una finestra sopra né si toglie il contesto.

**The One Thing Rule.** Sul telefono la plancia sta in una schermata sola e mostra una cosa alla volta in primo piano: niente pagina che scorre con tutti i pannelli.

### Inquadratura della conversazione
Quando si parla con Evelyn la telecamera della lente segue gli argomenti: dalla domanda inquadra subito il primo (mentre pensa), dalla risposta passa a ognuno nell'ordine in cui viene nominato (paese, agente, traffico, consegne, coda, telefoni e SIM, sistema), al ritmo della voce, al massimo cinque per risposta; poi torna alla vista intera. La lente è un cerchio che ingrandisce fino a 2,3 volte con un mirino di quattro parentesi che si stringono sul dettaglio. In basso un riquadro scuro con il bordo del colore dell'argomento (accento o segnale) e una linea che sale al centro: titolo in etichetta maiuscola, numero grande che si decodifica, una o due righe di dettaglio. Il pannello corrispondente si illumina. Un tocco sul reattore torna alla vista intera; con «riduci animazioni» niente zoom, solo il riquadro.

**The Follow The Talk Rule.** La telecamera si muove solo per quello di cui si sta parlando adesso: niente giri automatici a vuoto.

### Verdetto
Una pillola sotto il reattore che dice lo stato in una riga: pallino e parola del colore di segnale («Tutto in ordine», «3 da guardare», «Urgente», «Servizio fermo») e accanto la cosa più importante. Un tocco chiede la situazione a Evelyn. Quando cambia manda un'onda del suo colore.

### Scheda di conferma
Per le azioni che Evelyn propone: contorno d'accento, fondo notte profonda tinto d'accento, «Da confermare» in piccolo sopra il testo, pulsanti «Esegui» (accento pieno, il doppio della larghezza) e «No» (contorno).

### Navigation
Intestazione fissa con nome e stato di Evelyn a sinistra e tre pulsanti-icona a destra (plancia/conversazione, dati, impostazioni). Le impostazioni sono a schede a pillola; sul telefono le finestre sono a tutto schermo.

## Do's and Don'ts

### Do:
- **Do** collega ogni animazione a un dato vero del gateway (ritmo degli SMS, minuto nuovo, aggiornamento, strumenti usati).
- **Do** usa i colori di segnale (#8ef0c1, #f2b35b, #ff7a85) solo per lo stato, con il testo che dice la stessa cosa.
- **Do** metti i numeri in Chakra Petch con cifre tabellari e falli scorrere a rulli quando cambiano.
- **Do** ferma il disegno del reattore quando la plancia non si vede e con «riduci animazioni» porta i valori subito al dato giusto.
- **Do** tieni un solo momento focale per volta: quando Evelyn pensa e risponde, il resto resta quieto.
- **Do** usa decelerazioni morbide (cubic-bezier(.16,1,.3,1)) per gli arrivi.
- **Do** tieni i disegni del canvas a ~60 al secondo al massimo anche sugli schermi a 120-165 Hz, rallentali (25 al secondo) quando il reattore è coperto dalla scheda del giro e fermali dietro un pannello grande (HUD-FLUID-v1).
- **Do** raggruppa i tratti dello stesso colore in un solo percorso (tacche, connessioni della sfera, stelle): pochi stroke per fotogramma.

### Don't:
- **Don't** mostrare dati inventati o animazioni che fingono un'attività che non c'è.
- **Don't** usare il rosso per decorare o per dati che non sono un problema.
- **Don't** aggiungere ombre portate a pannelli e pulsanti: la profondità è luce.
- **Don't** usare curve a rimbalzo o elastiche.
- **Don't** scrivere l'azzurro a mano nei componenti: l'accento lo sceglie l'utente.
- **Don't** usare shadowBlur o un gradiente nuovo per particella a ogni fotogramma nel canvas: bagliori pre-disegnati.
- **Don't** animare all'infinito filter, box-shadow, background-position o una sfocatura sopra qualcosa che si muove: solo trasparenza (opacity) e spostamento (transform); l'alone va in uno pseudo-elemento fermo che cambia trasparenza.
- **Don't** scrivere stili inline o variabili CSS a ogni fotogramma: solo quando il valore cambia.
