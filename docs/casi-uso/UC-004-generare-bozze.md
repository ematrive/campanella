# UC-004 — Generare le bozze dell'orario

| Campo | Valore |
|---|---|
| **Area** | Bozze |
| **Attore** | Referente orario |
| **Frequenza** | Più volte a inizio anno |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-004-generare-bozze.spec.ts](../../tests/casi-uso/uc-004-generare-bozze.spec.ts) |

## Precondizioni
- Un anno scolastico con lezioni da mettere in orario e senza dati bloccanti (qui: la scuola di esempio).

## Postcondizioni
- Le bozze generate sono salvate nel file dell'istituto, con il motore, il seme e il tempo usati.

## Trigger
I dati dell'anno sono pronti e l'utente vuole gli orari.

## Scenario principale
1. Nella scheda Bozze l'utente sceglie quante bozze (1–10) e il tempo per ciascuna (10 s – 5 min).
2. «Genera bozze» avvia la generazione in background: compare l'avanzamento («Bozza 1 di 2…», secondi trascorsi) con il pulsante «Ferma».
3. Alla fine l'app dice quante bozze sono pronte e le elenca dalla migliore (punteggio più basso), ognuna con i conteggi degli avvisi.
4. La bozza selezionata (la prima) mostra il suo orario, classe per classe.
5. «Tutti gli avvisi» elenca gli avvisi della bozza, dal più grave.
6. Una nuova generazione aggiunge bozze a quelle esistenti.

## Scenari alternativi
- **A1 — Eliminare una bozza**: il cestino, dopo conferma, la toglie.
- **A2 — Motore di riserva**: senza `sat_runner` le bozze vengono da Pumpkin; l'app lo dice («Motore di riserva in uso»). Il caso d'uso passa con tutti e due i motori.
- **E1 — Generazione già in corso**: il backend rifiuta una seconda generazione (verificato dal test del backend).

## Regole
- Ogni bozza è spinta lontano dalle precedenti (diversità) e prova prima a mettere tutte le lezioni; se non ci riesce, ammette lezioni senza posto, con avviso bloccante.
- Gli avvisi si ricalcolano a ogni lettura: seguono i dati attuali.
- Gravità: obbligatoria → bloccante, importante → grave, preferenza → lieve; lezione senza posto e sovrapposizioni → bloccante.

## Criteri di validazione
- [x] L'avanzamento mostra «Bozza 1 di 2…» e il pulsante «Ferma».
- [x] Messaggio «2 bozze pronte.»; due bozze in elenco.
- [x] L'ordine dell'elenco è quello del backend, per punteggio crescente; la prima mostra il suo punteggio.
- [x] Gli avvisi sono in ordine di gravità.
- [x] Dopo una seconda generazione le bozze sono 3; dopo l'eliminazione 2.

## Riferimenti
- Interfaccia: `src/features/drafts/Drafts.tsx`, `src/features/timetable/Warnings.tsx`
- Backend: `generate_start`, `generate_status`, `drafts`, `draft`, `draft_delete` (`crates/campanella-app/src/api.rs`); `generate_with` (`crates/orario-core/src/generate.rs`)
- Manuale: [Generare le bozze](../manuale/05-bozze.md)
