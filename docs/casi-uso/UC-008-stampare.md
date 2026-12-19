# UC-008 — Stampare l'orario di una classe, di tutte le classi, di tutti i docenti

| Campo | Valore |
|---|---|
| **Area** | Stampa |
| **Attore** | Referente orario, segreteria |
| **Frequenza** | A inizio anno e a ogni cambio |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-008-stampare.spec.ts](../../tests/casi-uso/uc-008-stampare.spec.ts) |

## Precondizioni
- L'anno ha un orario definitivo (o si guarda una bozza: la stampa riporta «Bozza N»).

## Postcondizioni
- Una pagina HTML pronta per la stampa è scritta nella cartella temporanea e aperta nel browser, che mostra la finestra di stampa (anche «Salva come PDF»).

## Trigger
Bisogna appendere, consegnare o pubblicare l'orario.

## Scenario principale
1. Vista «Classi», classe 3B: «Stampa» prepara una pagina con la sola classe, intestata con istituto, anno scolastico e stato («Orario definitivo»); l'app avvisa che la pagina è aperta nel browser.
2. «Stampa tutte le classi»: una pagina A4 orizzontale per classe.
3. Vista «Docenti», «Stampa tutti i docenti»: una pagina per docente, con il plesso di ogni lezione per chi lavora su più plessi.

## Scenari alternativi
- **A1 — Stampare una bozza**: dalla scheda Bozze la stampa riporta «Bozza N» invece di «Orario definitivo».

## Regole
- Una pagina per classe o docente (interruzione di pagina dopo ciascuna), A4 orizzontale, colori conservati.
- Nell'app desktop la pagina si apre nel browser predefinito, che la stampa da sé al caricamento.

## Criteri di validazione
- [x] Pagina singola: un solo foglio, titolo «3B», istituto, «Anno scolastico 2026/27», «Orario definitivo», giorni, `A4 landscape`, `window.print()`.
- [x] Tutte le classi: tanti fogli quante le classi dell'anno.
- [x] Tutti i docenti: tanti fogli quanti i docenti, con il plesso delle lezioni.

## Riferimenti
- Interfaccia: `src/features/timetable/print.tsx`, `TimetablePane.tsx`
- Backend: `print` (`crates/campanella-app/src/api.rs`); apertura nel browser in `src-tauri/src/lib.rs`
- Manuale: [L'orario definitivo](../manuale/05-orario-definitivo.md)
