# Campanella: regole per lo sviluppo

Piano del progetto: `docs/piano.md` (decisioni, risultati della prova dei motori, fasi).

## Struttura

- `crates/orario-core`: modello, controllo dei vincoli, formulazione, motori. Niente interfaccia.
- `crates/campanella-app`: il backend dell'app **senza Tauri**: file dell'istituto (SQLite,
  `store.rs`) e tutti i comandi in `api::App::call(nome, json)`. Il binario `campanella-e2e` lo
  espone in HTTP per i test dei casi d'uso.
- `src-tauri`: l'app desktop, un solo comando Tauri `call` che passa a `App::call`, più quello che
  fa solo il desktop (aprire la stampa nel browser, aggiornamenti). `sat_runner` è un
  `externalBin`: senza `src-tauri/binaries/sat_runner-<target>` l'app non compila
  (`pnpm sat-runner` lo scarica dal rilascio `sat-runner-v9.15`, fatto da
  `.github/workflows/sat-runner.yml`).
- `src/`: interfaccia React; `src/lib/api.ts` ha i tipi e le chiamate.

## Regole

- **Nucleo senza interfaccia.** Modello, controllo dei vincoli e generazione stanno in
  `crates/orario-core`, che non dipende da Tauri. Il controllo dei vincoli (`eval.rs`) e la
  formulazione (`formulate.rs`) devono contare le stesse cose con gli stessi pesi: il test
  `solver_objective_matches_evaluator` lo verifica. Una regola nuova si aggiunge in `model.rs`
  (`Rule`), in `eval.rs` e in `formulate.rs`, con un caso nel test.
- **Motori.** CP-SAT (OR-Tools) come programma separato `sat_runner` (`engines/cpsat.rs`, modello
  in formato testo); Pumpkin (Rust puro) per i test che non hanno OR-Tools. Il test con CP-SAT è
  `#[ignore]`: `SAT_RUNNER=/percorso/sat_runner cargo test --release -- --ignored --test-threads=1` (uno alla
  volta: ognuno usa tutti i core).
- **Giornata dell'insegnante** sulla griglia del suo plesso principale (`Grid::axis`): le ore degli
  altri plessi si allineano per orario, non per numero d'ora.
- **Ogni funzione nuova arriva con** il suo caso d'uso (`docs/casi-uso/UC-NNN-*.md`, modello in
  `00-introduzione.md`), il suo test (`tests/casi-uso/uc-NNN-*.spec.ts`, sull'app vera tramite
  `campanella-e2e`), il capitolo del manuale in italiano e inglese (`docs/manuale`, `docs/manual`:
  è anche la guida dentro l'app) con le immagini (`pnpm docs:screenshots`, con `SAT_RUNNER`), i
  testi in `src/i18n/en/*.json`, i test del backend (`crates/campanella-app/tests/api.rs`).
  Niente capitoli o casi d'uso per funzioni che non ci sono ancora.
- **Verifiche prima di consegnare**: `cargo test --workspace`; `pnpm build`; `pnpm docs:check`;
  `pnpm i18n:check`; `cargo build -p campanella-app --bin campanella-e2e && pnpm test:uc` (e
  `pnpm test:uc:en`). Con `SAT_RUNNER=/percorso/sat_runner` i casi d'uso usano CP-SAT, senza Pumpkin:
  devono passare con tutti e due.
- **Dati veri mai nel repository** (è pubblico): solo la scuola inventata di `sample.rs` e la demo
  di `demo.rs`. Se cambia `demo.rs` (o il formato dei dati) va rifatto il file della demo,
  `demo/demo-secondaria.campanella-backup`:
  `SAT_RUNNER=… cargo run --release -p campanella-app --example demo-backup`.
- **Mac e Windows.** Percorsi solo con `PathBuf`.
- **Lingua.** Interfaccia, messaggi, manuale e CHANGELOG in italiano e in inglese (i messaggi del
  nucleo sono `Text { it, en }`); commenti nel codice in inglese.
- **Formattazione.** Niente formattatori su file interi: modifica solo le righe toccate.
- **Rust.** Compila sempre con il limite di memoria:
  `systemd-run --user --scope -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=150% -- nice -n 19 env CARGO_BUILD_JOBS=1 ~/.cargo/bin/cargo …`
