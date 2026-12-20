# Campanella — piano

App desktop (Mac, poi Windows) per costruire l'orario settimanale di una scuola o di un istituto
comprensivo (infanzia, primaria, secondaria di I grado, più plessi anche in paesi diversi).
Dimensione tipica: fino a ~40 insegnanti, ~20 classi, 2–4 plessi.

## Decisioni

- **Stack come il progetto lezioni**: Tauri 2 + React 19 + Vite + Tailwind 4 + pnpm, backend
  Rust 2024, interfaccia in italiano e inglese, aggiornamenti firmati, OpenRouter, chiave nel
  portachiavi del sistema.
- **Nucleo indipendente dall'interfaccia** (`crates/orario-core`): modello dei dati, controllo dei
  vincoli (`eval.rs`), formulazione (`formulate.rs`), motori (`engines/`). Il controllo dei
  vincoli serve sia per gli avvisi delle bozze sia per le modifiche a mano.
- **Le assegnazioni insegnante → classe → materia → ore le inserisce l'utente**; l'app costruisce
  l'orario settimanale.
- **Ogni regola, anche obbligatoria, è una penalità**: il motore restituisce sempre una bozza; le
  regole non rispettate diventano avvisi bloccanti, gravi o lievi. Le sovrapposizioni (classe,
  insegnante, palestra, tempo di viaggio tra plessi) sono invece vincoli veri.
- **L'AI traduce le regole scritte in italiano in vincoli del catalogo**, che l'utente conferma.
  I nomi vengono anonimizzati prima di essere inviati a OpenRouter. L'app funziona senza AI.
- **PDF** dalla stampa di pagine HTML (come lezioni).

## Fase 0: prova dei motori (dicembre 2026)

Scuola di prova `sample::comprensivo()`: infanzia (3 sezioni a turni), primaria (5 classi, 27 ore),
secondaria in un altro paese (6 classi, 30 ore), insegnanti di religione e musica su due plessi.
335 lezioni, ~12.600 variabili 0/1, ~4.600 vincoli. Stesso modello lineare per i due motori.

| Motore | Modello, thread | Tempo | Risultato |
|---|---|---|---|
| Pumpkin 0.5 (Rust puro) | rilassato, 1 | 60 s | 60 avvisi bloccanti (lezioni non collocate) |
| Pumpkin 0.5 | rigido poi rilassato, 1 | 60 + 60 s | nessuna soluzione |
| CP-SAT 9.15 (`sat_runner`) | rigido, 1 | 60 s | 2 bloccanti, 26 gravi |
| CP-SAT 9.15 | rigido, 6 | 30 s × 3 bozze | 0 bloccanti in ogni bozza, punteggio 160–261, bozze diverse quasi in ogni lezione |
| CP-SAT 9.15, scenario impossibile | rigido, 8 | 30 s | viola solo le 6 ore minime inevitabili, indicando il vincolo |

(Macchina di sviluppo Linux con 6 core.)

**Scelta: CP-SAT** (confermata dalla CI su Linux, Mac e Windows), eseguito come programma separato (`sat_runner`, modello in formato testo,
nessun collegamento C++ nel codice Rust). Pumpkin resta disponibile per i test senza OR-Tools.

Accorgimenti emersi:
- prima si cerca un orario con tutte le lezioni collocate; solo se non esiste si ammettono ore
  scoperte (il modello rigido è molto più veloce da risolvere);
- i cambi di plesso vanno contati esattamente (A→B→A = 2), non come numero di plessi;
- i giorni liberi si contano solo tra i giorni di apertura dei plessi dell'insegnante;
- la varietà tra le bozze viene dal seme casuale e da una piccola penalità per le lezioni nello
  stesso posto delle bozze precedenti.

Distribuzione (archivi ufficiali OR-Tools 9.15):
- Linux: `sat_runner` + 89 librerie, 66 MB;
- Mac arm64 e x86_64 (archivi separati): `sat_runner` c'è, macOS minimo 11.0 (come lezioni), ma
  241 file di libreria, 78 MB per architettura;
- Windows: `sat_runner.exe` + 14 DLL, ~90 MB.

Fatto: `.github/workflows/sat-runner.yml` compila OR-Tools dai sorgenti con le dipendenze
statiche (Abseil, Protobuf… OR-Tools le farebbe condivise: il workflow lo corregge), solo
`sat_runner`, una volta per versione, e per il Mac unisce le due architetture con `lipo`; i
programmi stanno nel rilascio `sat-runner-v9.15`. Ripiego, se servisse: includere le librerie
precompilate come risorse dell'app.

Problemi noti del nucleo, da sistemare prima dell'interfaccia di modifica:
- un blocco su un'ora non ammessa (fuori dall'orario della classe) oggi viene ignorato in
  silenzio, ma la lezione resta segnata come bloccata;
- due blocchi in conflitto rendono impossibili entrambi i modelli: la bozza esce senza le altre
  lezioni; serve un controllo dei blocchi prima di generare;
- con plessi a orari molto diversi le ore buche si contano sulla griglia del plesso principale
  (ragionevole, ma da verificare con orari veri).

## Fasi

0. Prova dei motori e impianto del progetto: Tauri da lezioni, backend senza Tauri
   (`crates/campanella-app`), casi d'uso automatici con Playwright (in Chromium, sul backend vero),
   manuale e guida nell'app. In CI (19/12/2026), su Linux, Mac e Windows: `sat_runner` senza
   librerie risolve la scuola di esempio e l'app vera parte e lo usa.
   Già pronto, in anticipo sulle fasi: file dell'istituto e anni scolastici (copia dal
   precedente), dati in sola lettura, generazione delle bozze in background con avanzamento e
   «Ferma», scelta del definitivo, orario per classe e per docente, stampa (fasi 3 e 5 in parte).
1. Anagrafiche: istituto, plessi, anni scolastici, insegnanti, classi, assegnazioni; copia
   dall'anno precedente; import CSV.
2. Vincoli da moduli guidati (catalogo) e avvisi in tempo reale.
3. Generazione: N bozze in background con avanzamento, confronto, scelta del definitivo.
4. Modifica a mano: griglia per classe, insegnante, plesso; trascina, scambia, blocca; avvisi in
   tempo reale; «rigenera il resto».
5. PDF e storico: per insegnante, per classe, per plesso; anni passati in sola lettura.
6. AI: regole in linguaggio naturale → vincoli (anonimizzati, confermati); spiegazione degli avvisi.
7. Cambi in corso d'anno: supplenze, nuove versioni dell'orario con meno spostamenti possibile.

Stato al 20/12/2026 (casi d'uso UC-011…UC-018):

- Fasi 1–2 fatte: inserimento e modifica di plessi (campanella con «Compila»), docenti (anche
  incollando un elenco da un foglio di calcolo), classi (copia delle materie da un'altra classe),
  materie, spazi, tempi di viaggio; regole con i moduli. Non c'è ancora un import CSV vero.
- Fase 4 in gran parte: modifica a mano a clic (non trascinando) con le caselle colorate dal
  backend, scambi, lezioni fissate, annulla. Manca la vista per plesso.
- Fase 5: storico delle versioni del definitivo (vedere, stampare, ripristinare). Gli anni passati
  restano modificabili.
- Fase 6: regole a parole con OpenRouter (nomi tolti prima dell'invio, conferma, chiave nel
  portachiavi). Manca la spiegazione degli avvisi.
- Fase 7: sostituzione di un docente con versione automatica; nuove bozze che partono dal
  definitivo e cambiano il meno possibile (ogni spostamento costa, CP-SAT parte dal definitivo con
  `solution_hint`; con Pumpkin la bozza resta quella di partenza se non trova di meglio).
- In più: backup e ripristino in un file `.campanella-backup`; demo per i docenti (due plessi di
  secondaria, `crates/orario-core/src/demo.rs`, file pronto in `demo/`, rigenerato da
  `examples/demo-backup.rs`).

## Dati

Un file SQLite per istituto, in una cartella scelta dall'utente (facile da copiare e salvare).
Nel repository pubblico solo dati inventati.
