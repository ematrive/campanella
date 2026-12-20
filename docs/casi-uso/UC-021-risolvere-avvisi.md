# UC-021 — Risolvere gli avvisi: rimedi verificati e spiegazione

| Campo | Valore |
|---|---|
| **Area** | Orario |
| **Attore** | Referente orario |
| **Frequenza** | Quando l'orario ha avvisi bloccanti o gravi |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-021-risolvere-avvisi.spec.ts](../../tests/casi-uso/uc-021-risolvere-avvisi.spec.ts) |

## Precondizioni
- La demo per i docenti aperta, con la chiave di OpenRouter. Il test aggiunge una regola obbligatoria che l'orario definitivo non rispetta (un docente non disponibile in un giorno in cui insegna): un avviso bloccante. Nel test OpenRouter è un server finto (`fixtures.ts`) che nella spiegazione ripete il primo codice di docente che trova.

## Postcondizioni
- Con «Applica»: la regola è un gradino più leggera e c'è una bozza nuova con l'orario trovato; l'orario definitivo non cambia.

## Trigger
L'orario ha avvisi bloccanti o gravi e il referente non sa come toglierli.

## Scenario principale
1. Nell'orario definitivo, «Risolvi gli avvisi».
2. «Cerca rimedi»: Campanella ricalcola con le stesse regole dall'orario attuale, poi alleggerisce una alla volta le regole coinvolte (al massimo 6) e ricalcola ogni volta; mostra solo i cambi che migliorano, con gli avvisi prima e dopo. Il primo rimedio porta i bloccanti a 0.
3. «Spiega gli avvisi»: l'AI spiega a parole; nel testo inviato i docenti sono codici, nella risposta tornano nomi. La risposta è nella lingua dell'interfaccia.
4. «Applica» sul primo rimedio: Campanella dice che ha creato una bozza nuova; le bozze passano da 3 a 4.

## Scenari alternativi
- **A1 — Nessun rimedio**: se nessun cambio di una sola regola migliora, lo dice e suggerisce la spiegazione o di parlare con i docenti.
- **A2 — Ferma**: la ricerca si può fermare; i rimedi già trovati restano.
- **A3 — Senza chiave**: i rimedi funzionano lo stesso; la spiegazione chiede la chiave.

## Regole
- Rimedi senza AI (`remedies.rs`): candidati sono le regole degli avvisi bloccanti e gravi, poi le altre regole obbligatorie e importanti dei docenti coinvolti; 10 secondi a prova; ricalcolo con «cambia il meno possibile» dall'orario di partenza (come in [UC-018](UC-018-rigenerare-alcuni.md)); le lezioni fissate restano.
- Un rimedio che cambia una regola compare solo se fa meglio (meno bloccanti, poi meno gravi) del ricalcolo con le stesse regole.
- Una ricerca alla volta, e non insieme a una generazione di bozze.
- Spiegazione (`ai_explain`): avvisi, regole dei docenti coinvolti, ore e plessi, rimedi trovati, campanelle; docenti come codici (`ai::Pseudonyms`); `data_collection: deny`.

## Criteri di validazione
- [x] Il pulsante c'è con avvisi bloccanti o gravi e apre la finestra.
- [x] Almeno un rimedio, il primo con «bloccanti: N → 0».
- [x] Il corpo ricevuto dal server finto non contiene nomi; la risposta mostrata non contiene codici; il riquadro «Inviato a…» sì.
- [x] Dopo «Applica», 4 bozze.

## Riferimenti
- Interfaccia: `src/features/warnings/WarningsHelp.tsx`, `src/features/final/FinalPane.tsx`, `src/features/drafts/Drafts.tsx`
- Backend: `remedies_start`, `remedies_status`, `remedies_cancel`, `remedies_apply`, `ai_explain` (`crates/campanella-app/src/api.rs`), `remedies.rs`, `ai.rs`
- Manuale: [L'orario definitivo](../manuale/06-orario-definitivo.md)
