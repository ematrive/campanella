# UC-016 — Modificare a mano l'orario definitivo

| Campo | Valore |
|---|---|
| **Area** | Orario |
| **Attore** | Referente orario |
| **Frequenza** | Dopo la scelta del definitivo, per i ritocchi |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-016-modifica-a-mano.spec.ts](../../tests/casi-uso/uc-016-modifica-a-mano.spec.ts) |

## Precondizioni
- La demo aperta, con orario definitivo.

## Postcondizioni
- La lezione spostata è nel nuovo posto ed è fissata; l'orario è salvato.

## Trigger
L'utente vuole spostare una lezione che la bozza ha messo in un posto scomodo.

## Scenario principale
1. «Modifica a mano», poi un clic su una lezione: le caselle in cui può andare si colorano (meglio, uguale, peggio, bloccante).
2. Un clic su una casella colorata sposta la lezione (scambiandola con quella che c'era, se di un'altra materia) e la fissa (●).
3. «Annulla modifica» la riporta dov'era.
4. «Fissa» blocca una lezione dov'è; «Sblocca» la libera.

## Scenari alternativi
- **A1 — Esc**: la lezione resta dov'è e i colori spariscono.
- **A2 — «Fine modifiche»**: si torna alla consultazione.

## Regole
- I colori vengono dal backend (`moves`), che valuta ogni posto possibile con le stesse regole delle bozze.
- Le lezioni fissate restano al loro posto se si rigenera (UC-018).

## Criteri di validazione
- [x] Dopo lo spostamento il backend ha la lezione in un altro posto, con `pinned: true`.
- [x] Dopo «Annulla modifica» la lezione è al posto di prima.

## Riferimenti
- Interfaccia: `src/features/final/FinalPane.tsx`, `src/features/timetable/TimetablePane.tsx`, `WeekTable.tsx`, `src/lib/grid.ts`
- Backend: `moves`, `final_save` (`crates/campanella-app/src/api.rs`); test `move_lessons_by_hand`
- Manuale: [Durante l'anno](../manuale/07-durante-l-anno.md)
