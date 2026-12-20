# UC-018 — Un cambio durante l'anno: nuove bozze che cambiano il meno possibile

| Campo | Valore |
|---|---|
| **Area** | Durante l'anno |
| **Attore** | Referente orario |
| **Frequenza** | Quando cambia la disponibilità di un docente o una materia |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-018-rigenerare-alcuni.spec.ts](../../tests/casi-uso/uc-018-rigenerare-alcuni.spec.ts) |

## Precondizioni
- La demo aperta, con orario definitivo; da febbraio Anna Bellandi non può più il lunedì (regola obbligatoria nuova), giorno in cui ha lezione.

## Postcondizioni
- Una nuova bozza che rispetta la regola nuova spostando pochissime lezioni; scelta come definitivo, l'orario di prima è nello storico.

## Trigger
Un cambio a metà anno che non deve stravolgere l'orario di tutti.

## Scenario principale
1. In «Bozze», «Parti dall'orario definitivo e cambia il meno possibile».
2. La bozza generata non ha più lezioni di Anna Bellandi il lunedì, nessun avviso bloccante, e sposta meno del 10% delle lezioni (in prova: 11–26 lezioni su 328, secondo il tempo e il computer).
3. Scelta come definitivo, l'orario di prima va nello storico.

## Scenari alternativi
- **A1 — Motore di riserva (Pumpkin)**, che non sa partire da un orario dato: se non trova di meglio, la bozza è l'orario di partenza con i suoi avvisi; non è mai peggio (il test lo verifica senza `SAT_RUNNER`).

## Regole
- Ogni lezione spostata rispetto al definitivo costa nel calcolo più di due preferenze: si sposta solo per togliere un avviso grave o bloccante, o per dare posto a una lezione nuova.
- CP-SAT parte dall'orario definitivo (`solution_hint` nel modello).
- Le lezioni fissate a mano restano dove sono.

## Criteri di validazione
- [x] Con CP-SAT: zero lezioni di Anna Bellandi il lunedì, nessun bloccante, poche lezioni spostate (anche il test del backend `cpsat_changes_as_little_as_possible`, con `SAT_RUNNER`).
- [x] Con qualsiasi motore: il punteggio della bozza non è peggiore di quello di partenza (anche `generate_again_never_worse`); una versione nello storico dopo la scelta.

## Riferimenti
- Interfaccia: `src/features/drafts/Drafts.tsx`
- Backend: `generate_start` con `keep` (`crates/campanella-app/src/api.rs`); `Keep` in `crates/orario-core/src/generate.rs`, `keep` e `hint` in `formulate.rs`
- Manuale: [Durante l'anno](../manuale/07-durante-l-anno.md)
