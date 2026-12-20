# UC-009 — Preparare il nuovo anno scolastico copiando il precedente

| Campo | Valore |
|---|---|
| **Area** | Anni scolastici |
| **Attore** | Referente orario |
| **Frequenza** | Una volta all'anno |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-009-nuovo-anno.spec.ts](../../tests/casi-uso/uc-009-nuovo-anno.spec.ts) |

## Precondizioni
- L'istituto ha almeno un anno scolastico (qui: 2026/27 della scuola di esempio).

## Postcondizioni
- Esiste il nuovo anno con una copia dei dati dell'anno scelto; l'anno di partenza non cambia.

## Trigger
Comincia la preparazione dell'anno scolastico successivo.

## Scenario principale
1. «Nuovo anno» propone il nome dell'anno dopo l'ultimo (2027/28) e, come dati di partenza, la copia dei dati dell'ultimo anno.
2. «Crea»: il nuovo anno è selezionato e ha gli stessi dati (stesso riepilogo), nessuna bozza e nessun orario definitivo.
3. Gli anni sono elencati dal più recente; l'anno precedente è rimasto com'era.

## Scenari alternativi
- **A1 — Rinominare**: la matita rinomina l'anno; un nome già usato è rifiutato con un messaggio.
- **A2 — Eliminare**: il cestino, dopo conferma, elimina l'anno con bozze e orario; con «Annulla» non succede nulla.
- **A3 — Anno vuoto**: come dati di partenza si può scegliere «Anno vuoto» (UC-002).

## Regole
- Si copiano plessi, docenti, classi, materie e regole; non si copiano bozze e orario.

## Criteri di validazione
- [x] Nome proposto «2027/28», dati di partenza «Copia dei dati del 2026/27».
- [x] Stesso riepilogo nel nuovo anno e nel vecchio; nel nuovo «Nessuna bozza per ora.» e nessun orario definitivo.
- [x] Ordine degli anni: 2027/28, 2026/27.
- [x] A1: «esiste già» per un nome usato, poi rinomina riuscita.
- [x] A2: con «Annulla» gli anni restano 2; confermando resta solo 2026/27.

## Riferimenti
- Interfaccia: `src/App.tsx` (finestra «Nuovo anno scolastico», `nextYearName`)
- Backend: `year_new` con `copyFrom`, `year_rename`, `year_delete` (`crates/campanella-app/src/api.rs`)
- Manuale: [Anni scolastici](../manuale/08-anni-scolastici.md)
