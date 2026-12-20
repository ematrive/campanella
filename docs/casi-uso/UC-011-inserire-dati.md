# UC-011 — Inserire i dati: plessi, docenti, classi, materie

| Campo | Valore |
|---|---|
| **Area** | Dati |
| **Attore** | Referente orario |
| **Frequenza** | All'inizio di ogni anno scolastico, poi a ogni cambio |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-011-inserire-dati.spec.ts](../../tests/casi-uso/uc-011-inserire-dati.spec.ts) |

## Precondizioni
- Un istituto aperto con un anno scolastico vuoto.

## Postcondizioni
- L'anno ha un plesso con la sua campanella, i docenti, una classe e le sue materie; si possono generare le bozze.

## Trigger
L'utente prepara i dati dell'anno nella scheda «Dati».

## Scenario principale
1. Il riepilogo di un anno vuoto mostra «Da dove cominciare».
2. «Nuovo plesso»: nome, paese e campanella; «Compila» riempie 5 ore da 60 minuti dalle 8:00, dal lunedì al venerdì.
3. «Incolla elenco» aggiunge tre docenti da un elenco con le ore di servizio, separate da punto e virgola o tabulazione; le righe vuote si saltano.
4. «Nuova classe» nel plesso: le ore da riempire sono quelle del plesso (25).
5. Le materie della classe, con docente e lezioni scritte come «2+2+2+2+2»: il conto della classe arriva a 25 su 25.
6. Il riepilogo non segnala nulla da correggere.
7. Con i dati a posto si genera una bozza senza avvisi bloccanti.

## Scenari alternativi
- **A1 — Copiare le materie da un'altra classe**: la nuova classe parte con le stesse materie e gli stessi docenti; le ore assegnate dei docenti salgono, e il riepilogo segnala chi supera le sue ore di servizio.
- **A2 — Eliminare una classe**: dopo la conferma spariscono anche le sue materie.
- **A3 — Spazi condivisi**: in «Spazi e spostamenti» si aggiunge una palestra; con un solo plesso non ci sono tempi di viaggio da indicare.
- **E1 — Lezioni scritte male** («2+x»): l'app spiega come si scrivono e non salva.
- **E2 — Ore che si sovrappongono** nella campanella: l'app lo dice e non salva.

## Regole
- Le ore di servizio sono facoltative e producono solo un avviso, mai un blocco.
- Le lezioni in compresenza non contano tra le ore da riempire della classe.
- Un plesso con classi non si elimina.

## Criteri di validazione
- [x] Campanella compilata: 5 righe, fine dell'ultima ora alle 13:00.
- [x] Conteggi «0 su 10», «0 su 25», «25 su 25», «20 su 10» dove previsto.
- [x] Avviso «Anna Rossi: 20 ore assegnate su 10 di servizio» dopo la copia.
- [x] La bozza generata non ha avvisi bloccanti.

## Riferimenti
- Interfaccia: `src/features/data/` (`DataPane`, `SitesEditor`, `TeachersEditor`, `ClassesEditor`, `SubjectsEditor`)
- Backend: `year_save`, `year` (`crates/campanella-app/src/api.rs`); controlli in `crates/orario-core/src/grid.rs`
- Manuale: [I dati di un anno scolastico](../manuale/03-dati.md)
