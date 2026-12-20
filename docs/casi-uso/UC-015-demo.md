# UC-015 — La demo per presentare l'app ai docenti

| Campo | Valore |
|---|---|
| **Area** | Primi passi |
| **Attore** | Referente orario, durante una presentazione |
| **Frequenza** | Una volta, o per ogni presentazione |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-015-demo.spec.ts](../../tests/casi-uso/uc-015-demo.spec.ts) |

## Precondizioni
- Nessun istituto aperto.

## Postcondizioni
- L'istituto inventato di Valfiorita è aperto, con 3 bozze e l'orario definitivo.

## Trigger
L'utente vuole mostrare l'app a chi la userà, senza dati veri.

## Scenario principale
1. «Demo per i docenti» chiede dove salvare e apre l'istituto sull'orario definitivo, con 3 bozze.
2. I dati: 2 plessi, 27 docenti, 12 classi; il riepilogo avverte che Davide Greco ha 8 ore assegnate su 18.
3. Il Plesso Torre è aperto anche il sabato fino alle 16:10; la 1A a tempo prolungato ha 34 ore su 34, la 2A ha l'orario ridotto.
4. L'orario definitivo non ha avvisi bloccanti; gli avvisi di Sara Lombardi (richieste impossibili insieme) sono spiegati.
5. L'orario di una docente su due plessi mostra i due plessi.

## Scenari alternativi
- Nessuno: un file che esiste già non viene sovrascritto, come in UC-002.

## Regole
- La demo è `demo/demo-secondaria.campanella-backup`, inclusa nell'app; si rigenera con `cargo run --release -p campanella-app --example demo-backup` (con `SAT_RUNNER`) dai dati di `crates/orario-core/src/demo.rs`.
- Solo nomi inventati.

## Criteri di validazione
- [x] Conteggi e avviso del riepilogo; nessun bloccante nel definitivo (anche dal backend).

## Riferimenti
- Interfaccia: `src/features/welcome/Welcome.tsx`
- Backend: `school_new` con `sample: "demo"`; `crates/orario-core/src/demo.rs`; test `demo_institute`, `demo_backup_in_the_repository`
- Manuale: [Backup e demo](../manuale/09-backup-e-demo.md)
