# UC-005 — Fermare una generazione lunga

| Campo | Valore |
|---|---|
| **Area** | Bozze |
| **Attore** | Referente orario |
| **Frequenza** | Ogni tanto |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-005-fermare-generazione.spec.ts](../../tests/casi-uso/uc-005-fermare-generazione.spec.ts) |

## Precondizioni
- Un anno scolastico pronto per generare (qui: la scuola di esempio).

## Postcondizioni
- Nessun calcolo resta attivo (il programma del motore è terminato); le bozze già finite sono salvate, quella a metà no.

## Trigger
L'utente ha avviato una generazione troppo lunga, o ha cambiato idea.

## Scenario principale
1. L'utente avvia 3 bozze da 1 minuto.
2. Dopo poco preme «Ferma»: entro pochi secondi l'avanzamento sparisce.
3. L'app dice quante bozze ha salvato; «Genera bozze» torna disponibile.

## Scenari alternativi
- **A1 — Chiusura dell'app durante la generazione**: l'app ferma il calcolo prima di uscire (`RunEvent::Exit` in `src-tauri/src/lib.rs`; non coperto dal test).

## Regole
- CP-SAT gira come programma separato: «Ferma» lo termina. Pumpkin controlla la richiesta mentre cerca. In tutti e due i casi la bozza non finita si scarta.

## Criteri di validazione
- [x] L'avanzamento sparisce entro 20 secondi da «Ferma».
- [x] Messaggio «Generazione fermata: N bozze salvate.»
- [x] Stato del backend: non in corso, fermata, 0 bozze salvate (fermata durante la prima).

## Riferimenti
- Interfaccia: `src/features/drafts/Drafts.tsx`
- Backend: `generate_cancel` (`crates/campanella-app/src/api.rs`); `CpSat::solve` (`crates/orario-core/src/engines/cpsat.rs`), `Pumpkin` (`engines/pumpkin.rs`)
- Manuale: [Generare le bozze](../manuale/05-bozze.md)
