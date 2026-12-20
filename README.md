# Campanella

Orario settimanale dei docenti per scuole e istituti comprensivi (infanzia, primaria, secondaria di
primo grado), anche con più plessi in paesi diversi. App desktop per Mac e Windows.

Weekly teacher timetables for Italian schools and *istituti comprensivi* (several sites, also in
different towns). Desktop app for Mac and Windows.

**Stato / Status:** in sviluppo, nessuna versione ancora rilasciata / in development, no release yet.

- Generazione automatica di più bozze con CP-SAT (OR-Tools), con avvisi gravi o lievi per i vincoli non rispettati.
- Regole per docente: giorni liberi, indisponibilità, ore buche, cambi di plesso, tempi di viaggio; anche scritte a parole (AI tramite OpenRouter, nomi anonimizzati).
- Modifica a mano, storico delle versioni, sostituzioni durante l'anno, backup e ripristino.
- Demo per presentare l'app: [`demo/demo-secondaria.campanella-backup`](demo/demo-secondaria.campanella-backup) (anche dal pulsante «Demo per i docenti»).
- Manuale / user guide: [`docs/manuale`](docs/manuale/01-introduzione.md) · [`docs/manual`](docs/manual/01-introduzione.md) (anche dentro l'app / also inside the app).
- Casi d'uso, ognuno con il suo test automatico: [`docs/casi-uso`](docs/casi-uso/00-introduzione.md).
- Piano e decisioni: [`docs/piano.md`](docs/piano.md); rilascio: [`docs/rilascio.md`](docs/rilascio.md).

## Sviluppo / Development

```bash
pnpm install
pnpm sat-runner                 # CP-SAT (OR-Tools) in src-tauri/binaries/ (pnpm tauri does it too if missing)
pnpm tauri dev                  # the app (OPENROUTER_API_KEY from .env, dev builds only; or Settings)
cargo test --workspace          # core, backend, app
cargo build -p campanella-app --bin campanella-e2e && pnpm test:uc   # use cases (Playwright)
SAT_RUNNER=$PWD/src-tauri/binaries/sat_runner-<target> cargo run --release -p campanella-app --example demo-backup   # demo file
```

Licenza / License: [MIT](LICENSE). Nel repository ci sono solo dati inventati.
