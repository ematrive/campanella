# UC-012 — Le regole dei docenti, con i moduli

| Campo | Valore |
|---|---|
| **Area** | Regole |
| **Attore** | Referente orario |
| **Frequenza** | All'inizio dell'anno e quando un docente chiede qualcosa |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-012-regole.spec.ts](../../tests/casi-uso/uc-012-regole.spec.ts) |

## Precondizioni
- La demo per i docenti aperta, con orario definitivo.

## Postcondizioni
- Le regole nuove sono salvate e gli avvisi dell'orario definitivo le tengono in conto.

## Trigger
Un docente chiede qualcosa (un giorno libero, un'indisponibilità, un limite di ore).

## Scenario principale
1. «Dati → Regole» elenca le regole in parole, con quanto contano e il loro perché.
2. L'elenco si filtra per docente.
3. «Nuova regola» (con il docente del filtro già scelto): Paola Gentile non disponibile il martedì, obbligatoria, con il motivo.
4. Gli avvisi bloccanti dell'orario definitivo aumentano subito.
5. La regola si modifica: diventa una preferenza, e gli avvisi bloccanti tornano come prima.
6. La regola si elimina, con conferma.

## Scenari alternativi
- **A1 — Altri tipi**: «al massimo 3 ore di fila»; «il sabato libero» (un giorno libero scelto tra i giorni indicati).
- **E1 — Fascia oraria impossibile** (dalle 11 alle 9): l'app lo dice e non salva.

## Regole
- Peso: obbligatoria → avviso bloccante, importante → grave, preferenza → lieve.
- Il testo della regola è generato dall'app nella lingua dell'interfaccia (`describe.rs`).

## Criteri di validazione
- [x] Testi delle regole come «Paolo Conti: non disponibile il lunedì dalle 8:00 alle 9:00».
- [x] Conteggio dei bloccanti del definitivo: più alto con la regola obbligatoria, uguale con la preferenza.

## Riferimenti
- Interfaccia: `src/features/data/RulesEditor.tsx`
- Backend: `year_save`, `year` (`crates/campanella-app/src/api.rs`); `crates/orario-core/src/describe.rs`, `eval.rs`
- Manuale: [Le regole dei docenti](../manuale/04-regole.md)
