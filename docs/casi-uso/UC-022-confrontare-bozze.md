# UC-022 — Confrontare due bozze

| Campo | Valore |
|---|---|
| **Area** | Bozze |
| **Attore** | Referente orario |
| **Frequenza** | Quando bisogna scegliere tra più bozze |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-022-confrontare-bozze.spec.ts](../../tests/casi-uso/uc-022-confrontare-bozze.spec.ts) |

## Precondizioni
- La demo per i docenti aperta (tre bozze), con la chiave di OpenRouter. Nel test OpenRouter è un server finto (`fixtures.ts`) che nel riassunto ripete il primo codice di docente che trova.

## Postcondizioni
- Nessuna: il confronto non cambia niente.

## Trigger
Il referente deve scegliere tra due bozze e vuole sapere chi ci guadagna e chi ci perde.

## Scenario principale
1. In Bozze, scelta la Bozza 1, «Confronta»: la Bozza 1 è la A, un'altra la B; in alto gli avvisi delle due e quante lezioni sono in un posto diverso.
2. Una riga per ogni docente per cui qualcosa cambia (giorni a scuola, giorni liberi, ore buche, cambi di plesso, avvisi), con «A → B», in verde se per il docente B è meglio e in rosso se è peggio; sotto, le regole rispettate in una sola delle due.
3. «Riassumi con l'AI»: poche righe a parole; i docenti partono come codici e tornano nomi.

## Scenari alternativi
- **A1 — La stessa bozza due volte**: «Per i docenti le due bozze sono uguali.»; il riassunto non si può chiedere.
- **A2 — Senza chiave**: il confronto c'è lo stesso; il riassunto chiede la chiave.

## Regole
- Il confronto non usa l'AI (`compare.rs`): giornata del docente sulla griglia del suo plesso principale come per gli avvisi (`teacher_days`); giorni liberi = giorni in cui i suoi plessi fanno lezione e lui no.
- All'AI arrivano solo i numeri del confronto e i testi delle regole, con i docenti come codici (`ai::Pseudonyms`); la risposta è nella lingua dell'interfaccia.

## Criteri di validazione
- [x] La bozza A è quella scelta; il riepilogo dice quante lezioni sono in un posto diverso.
- [x] Almeno una riga di docente con «→».
- [x] Il riassunto compare, senza codici; il corpo inviato non contiene il nome del primo docente della tabella.
- [x] Con la stessa bozza due volte: uguali, riassunto disattivato.

## Riferimenti
- Interfaccia: `src/features/drafts/CompareDialog.tsx`, `src/features/drafts/Drafts.tsx`
- Backend: `drafts_compare`, `ai_compare` (`crates/campanella-app/src/api.rs`), `compare.rs`, `ai.rs`
- Manuale: [Generare le bozze](../manuale/05-bozze.md)
