# UC-006 — Scegliere la bozza che diventa l'orario definitivo

| Campo | Valore |
|---|---|
| **Area** | Orario |
| **Attore** | Referente orario |
| **Frequenza** | Una o poche volte all'anno |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-006-scegliere-definitivo.spec.ts](../../tests/casi-uso/uc-006-scegliere-definitivo.spec.ts) |

## Precondizioni
- L'anno ha almeno due bozze (qui generate da 10 secondi ciascuna).

## Postcondizioni
- L'anno ha un orario definitivo, salvato nel file, con il riferimento alla bozza da cui viene.

## Trigger
L'utente ha confrontato le bozze e ne sceglie una.

## Scenario principale
1. Senza scelta, la scheda «Orario definitivo» invita a generare le bozze e sceglierne una, con «Vai alle bozze».
2. Sulla bozza 2 l'utente preme «Scegli come definitivo»: messaggio di conferma, la bozza prende l'etichetta «Definitivo», il pulsante diventa «È l'orario definitivo» (disattivato).
3. La scheda «Orario definitivo» mostra l'orario con i suoi avvisi.
4. Riaperto l'istituto, l'orario definitivo è ancora lì.

## Scenari alternativi
- **A1 — Sostituire il definitivo, annullando**: scegliendo un'altra bozza l'app chiede conferma; con «Annulla» non cambia nulla.
- **A2 — Sostituire il definitivo, confermando**: il definitivo diventa l'altra bozza.
- **A3 — Togliere il definitivo**: «Togli definitivo» lo toglie; le bozze restano.

## Regole
- L'orario definitivo è una copia della bozza: eliminare la bozza non lo cancella.
- I suoi avvisi si ricalcolano sui dati attuali (verificato dal test del backend `generate_choose_and_reopen`).

## Criteri di validazione
- [x] Etichetta «Definitivo» solo sulla bozza scelta, in ogni momento.
- [x] Titolo «Orario definitivo 2026/27» e griglia visibili, anche dopo il ricaricamento.
- [x] A1 lascia la scelta com'era; A2 la sposta; A3 riporta al messaggio iniziale con le bozze ancora presenti.

## Riferimenti
- Interfaccia: `src/features/drafts/Drafts.tsx`, `src/App.tsx` (scheda «Orario definitivo»)
- Backend: `draft_choose`, `final_clear`, `year` (`crates/campanella-app/src/api.rs`)
- Manuale: [L'orario definitivo](../manuale/06-orario-definitivo.md)
