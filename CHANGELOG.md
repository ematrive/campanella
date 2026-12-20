# Novità

## 0.2.2 — 20 dicembre 2026

- Corretta la finestra nera sui Mac con macOS 12 (e WebKit più vecchi): l'interfaccia ora è dentro la pagina e non si carica più da un file a parte, che quei sistemi rifiutavano.

## 0.2.1 — 20 dicembre 2026

- Se l'interfaccia non riesce a partire, la finestra lo dice e mostra l'errore da mandare, invece di restare vuota o nera; gli errori del programma finiscono anche in `campanella.log`.

## 0.2.0 — 20 dicembre 2026

- Richieste di tutti i docenti in una volta: si incollano le risposte di un modulo, le email o gli appunti e l'AI propone le regole docente per docente (i nomi partono come codici D1, D2…).
- Risolvi gli avvisi: Campanella prova da sola ad alleggerire una regola alla volta e ricalcola, mostrando solo i cambi che migliorano (applicabili come nuova bozza); l'AI spiega gli avvisi a parole.
- Confronto di due bozze: docente per docente giorni liberi, ore buche, cambi di plesso e avvisi, le regole rispettate in una sola; l'AI lo riassume a parole.
- Chiedi alla guida: domande a parole su come usare l'app, con la risposta presa dal manuale e i capitoli da leggere.
- Estensioni dei file più corte: `.cmpn` per l'istituto e `.cmpn-backup` per il backup; i file `.campanella` e `.campanella-backup` si aprono ancora.
- L'AI anche senza OpenRouter: in Impostazioni si può scegliere un agente installato sul computer (Claude Code, Codex, Antigravity CLI), che risponde con il proprio abbonamento o piano gratuito; «Prova» controlla che risponda.
- L'assistente: una colonna con una chat, in ogni pagina, che risponde con il manuale guardando la pagina in cui sei e propone azioni (regole da aggiungere, capitoli, «Risolvi gli avvisi», il confronto) da confermare con un clic.

## 0.1.0 — 20 dicembre 2026

Prima versione di prova.

- Un file per istituto, con i suoi anni scolastici; nuovo anno con la copia dei dati del precedente.
- Scuola di esempio per provare l'app: un comprensivo con infanzia, primaria e secondaria in due paesi.
- Inserimento dei dati: plessi con la loro campanella, docenti (anche incollando un elenco), classi, materie, palestre e laboratori, tempi di viaggio tra plessi.
- Regole dei docenti con i moduli, oppure scritte a parole e trasformate dall'AI (OpenRouter), con i nomi tolti prima dell'invio e la conferma prima di aggiungerle. La chiave resta nel portachiavi del sistema; il modello si sceglie nelle Impostazioni (consigliato Claude Haiku 5.5, oppure qualsiasi modello di OpenRouter).
- Generazione di più bozze con CP-SAT (OR-Tools), in background, con avanzamento e pulsante «Ferma».
- Avvisi bloccanti, gravi e lievi per ogni bozza; scelta dell'orario definitivo.
- Orario per classe e per docente (con il plesso di ogni lezione), stampa e PDF di una classe, di tutte le classi, di tutti i docenti.
- Modifica a mano dell'orario definitivo: caselle colorate per dove può andare una lezione, scambi, lezioni fissate, annulla.
- Storico delle versioni dell'orario definitivo; sostituzione di un docente durante l'anno; nuove bozze che partono dall'orario definitivo e cambiano il meno possibile.
- Backup e ripristino di tutto l'istituto in un file.
- Demo per i docenti: due plessi di secondaria di primo grado con 27 docenti inventati, qualche caso limite e l'orario già pronto.
- Guida dentro l'app; interfaccia in italiano e in inglese; aspetto chiaro o scuro.
- Aggiornamenti automatici: all'avvio l'app avvisa se c'è una versione nuova e, dopo l'aggiornamento, mostra le novità (anche da Impostazioni → Novità).
