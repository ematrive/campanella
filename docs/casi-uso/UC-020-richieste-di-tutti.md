# UC-020 — Le richieste di tutti i docenti in una volta

| Campo | Valore |
|---|---|
| **Area** | Regole |
| **Attore** | Referente orario |
| **Frequenza** | A inizio anno, quando arrivano le richieste dei docenti |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-020-richieste-di-tutti.spec.ts](../../tests/casi-uso/uc-020-richieste-di-tutti.spec.ts) |

## Precondizioni
- La demo per i docenti aperta, con la chiave di OpenRouter. Nel test OpenRouter è un server finto (`fixtures.ts`): una riga «D7: …» per docente; «venerdì» diventa un venerdì libero, il resto «non prima delle 10 il lunedì»; «palestra» non è una regola; una riga senza codice non è di nessuno.

## Postcondizioni
- Le regole spuntate sono aggiunte, con le parole del docente come nota.

## Trigger
Il referente ha raccolto le richieste di tutti (modulo, email, appunti) e vuole trasformarle in regole senza inserirle una per una.

## Scenario principale
1. In Impostazioni c'è la chiave di OpenRouter.
2. In Regole, «Richieste di tutti»: si incolla il testo e si preme «Proponi le regole». Le proposte sono raggruppate per docente, con le sue parole; quello che non diventa una regola («la palestra sempre al mattino») è scritto sotto il docente.
   - La regola che c'è già (il venerdì libero di Anna Bellandi) è segnata «c'è già» e non è spuntata.
   - «Mario Bianchi», che non è tra i docenti, resta tra le richieste «Non so di chi sono».
3. All'AI non arrivano i nomi: al loro posto i codici D1, D2…; «Inviato a…» mostra il testo partito.
4. «Aggiungi 1 regola»: la regola di Paolo Conti (obbligatoria) entra nell'elenco con le sue parole come nota.

## Scenari alternativi
- **E1 — Senza chiave**: come in [UC-013](UC-013-regole-a-parole.md), l'app dice di inserirla e non permette l'invio.

## Regole
- Codici: ogni docente ha il suo (`ai::Pseudonyms`); un nome completo, un cognome o un nome di battesimo che appartiene a un solo docente diventano il suo codice; un nome che hanno in due diventa «[DOCENTE?]» e la richiesta resta senza docente.
- Le regole proposte passano dagli stessi controlli di [UC-013](UC-013-regole-a-parole.md) (`ai::propose`); nessuna regola entra nei dati senza conferma.
- Le richieste chiedono a OpenRouter di non conservare i dati (`data_collection: deny`), con il modello scelto in Impostazioni.

## Criteri di validazione
- [x] Proposte per Anna Bellandi e Paolo Conti, con la parte non traducibile sotto Paolo Conti.
- [x] La regola già presente è segnata e non spuntata; Mario Bianchi è tra le richieste senza docente.
- [x] Il corpo ricevuto dal server finto non contiene «Bellandi» né «Conti»; il testo inviato ha i codici.
- [x] Regola aggiunta, obbligatoria, con la nota.

## Riferimenti
- Interfaccia: `src/features/data/BatchRulesDialog.tsx`, `src/features/ai/common.tsx`
- Backend: `ai_rules_batch` (`crates/campanella-app/src/api.rs`), `Pseudonyms`, `batch_body`, `propose_batch` (`ai.rs`)
- Manuale: [Le regole dei docenti](../manuale/04-regole.md)
