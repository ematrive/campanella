# Campanella: regole per lo sviluppo

Piano del progetto: `docs/piano.md` (decisioni, risultati della prova dei motori, fasi).

- **Nucleo senza interfaccia.** Modello, controllo dei vincoli e generazione stanno in
  `crates/orario-core`, che non dipende da Tauri. Il controllo dei vincoli (`eval.rs`) e la
  formulazione (`formulate.rs`) devono contare le stesse cose con gli stessi pesi: il test
  `solver_objective_matches_evaluator` lo verifica. Una regola nuova si aggiunge in `model.rs`
  (`Rule`), in `eval.rs` e in `formulate.rs`, con un caso nel test.
- **Motori.** CP-SAT (OR-Tools) come programma separato `sat_runner` (`engines/cpsat.rs`, modello
  in formato testo); Pumpkin (Rust puro) per i test che non hanno OR-Tools. Il test con CP-SAT è
  `#[ignore]`: `SAT_RUNNER=/percorso/sat_runner cargo test --release -- --ignored`.
- **Giornata dell'insegnante** sulla griglia del suo plesso principale (`Grid::axis`): le ore degli
  altri plessi si allineano per orario, non per numero d'ora.
- **Dati veri mai nel repository** (è pubblico): solo la scuola inventata di `sample.rs`.
- **Mac e Windows.** Percorsi solo con `PathBuf`.
- **Lingua.** Interfaccia, messaggi, manuale e CHANGELOG in italiano e in inglese (i messaggi del
  nucleo sono `Text { it, en }`); commenti nel codice in inglese.
- **Formattazione.** Niente formattatori su file interi: modifica solo le righe toccate.
- **Rust.** Compila sempre con il limite di memoria:
  `systemd-run --user --scope -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=150% -- nice -n 19 env CARGO_BUILD_JOBS=1 ~/.cargo/bin/cargo …`
