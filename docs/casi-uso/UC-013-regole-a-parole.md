# UC-013 — Le regole scritte a parole, trasformate dall'AI

| Campo | Valore |
|---|---|
| **Area** | Regole |
| **Attore** | Referente orario |
| **Frequenza** | Quando un docente scrive le sue richieste |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-013-regole-a-parole.spec.ts](../../tests/casi-uso/uc-013-regole-a-parole.spec.ts) |

## Precondizioni
- La demo per i docenti aperta. Nel test OpenRouter è un server finto (`fixtures.ts`): accetta solo la chiave «chiave-di-prova» e risponde con una regola per il lunedì e una parte non traducibile.

## Postcondizioni
- Le regole confermate sono aggiunte, con la frase originale come nota.

## Trigger
Un docente ha scritto le sue richieste in una frase.

## Scenario principale
1. Senza chiave di OpenRouter, «Scrivi a parole» dice di inserirla nelle Impostazioni e non permette l'invio.
2. In Impostazioni si inserisce la chiave (nell'app vera va nel portachiavi del sistema) e si sceglie il modello dell'AI (proposto: Claude Haiku 5.5; qui Mistral 5 Flash).
3. Si sceglie il docente e si scrive la richiesta; «Proponi le regole» mostra «non disponibile il lunedì fino alle 10:00» e, a parte, cosa non diventa una regola («uscire presto il martedì»).
4. All'AI non arrivano i nomi: nel testo inviato c'è «[DOCENTE]», e l'app mostra cosa ha inviato e a quale modello.
5. Si sceglie «Importante» e si aggiunge: la regola compare nell'elenco con la frase come nota.

## Scenari alternativi
- **E1 — Chiave rifiutata**: l'app dice che OpenRouter rifiuta la chiave e non aggiunge nulla.
- **A1 — Altro modello**: con «Altro modello di OpenRouter…» si scrive il nome di qualsiasi modello di OpenRouter (`fornitore/modello`); un nome scritto in un altro modo è rifiutato prima dell'invio.

## Regole
- Nomi e cognomi di tutti i docenti (anche solo il cognome) sono sostituiti prima dell'invio (`ai::anonymize`).
- Le richieste chiedono a OpenRouter di non conservare i dati (`data_collection: deny`).
- Il modello scelto resta su quel computer; se non risponde, OpenRouter prova con un altro (Claude Haiku 5.5, o Gemini 3.5 Flash Lite se quello scelto è Haiku).
- Nessuna regola entra nei dati senza conferma.

## Criteri di validazione
- [x] Il corpo della richiesta ricevuta dal server finto non contiene «Anna» né «Bellandi».
- [x] Proposta, parte non supportata, regola aggiunta con peso «Importante» e nota.
- [x] La richiesta va al modello scelto in Impostazioni (anche uno scritto a mano).

## Riferimenti
- Interfaccia: `src/features/data/RulesEditor.tsx` (`AiDialog`), `src/features/settings/SettingsDialog.tsx`
- Backend: `ai_status`, `ai_key_set`, `ai_rules` (`crates/campanella-app/src/api.rs`, `ai.rs`); portachiavi in `src-tauri/src/secrets.rs`
- Manuale: [Le regole dei docenti](../manuale/04-regole.md)
