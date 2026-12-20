# UC-024 — Usare un agente installato al posto di OpenRouter

| Campo | Valore |
|---|---|
| **Area** | AI |
| **Attore** | Referente orario |
| **Frequenza** | Una volta, nelle Impostazioni |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-024-agente-installato.spec.ts](../../tests/casi-uso/uc-024-agente-installato.spec.ts) |

## Precondizioni
- La demo per i docenti aperta, nessuna chiave di OpenRouter. Nel test Claude Code è «installato»: è `tests/casi-uso/fake-agent.mjs`, che prende la richiesta come `claude -p` e la gira all'OpenRouter finto di `fixtures.ts`; Codex e Antigravity CLI non ci sono.

## Postcondizioni
- Le richieste all'AI vanno all'agente scelto (la scelta resta su quel computer).

## Trigger
Il referente ha già un abbonamento o un piano gratuito di Claude Code, Codex o Antigravity e non vuole consumare crediti di OpenRouter.

## Scenario principale
1. In Impostazioni, «Chi risponde alle richieste all'AI» elenca OpenRouter e i tre agenti: quelli trovati con la loro versione, gli altri in grigio, «non installato», con il link per installarli.
2. Scelto Claude Code, la chiave di OpenRouter sparisce; «Prova» manda una domanda minima: «Claude Code risponde.»
3. Le regole a parole passano dall'agente: proposta come con OpenRouter, «Inviato a Claude Code», nessun nome nel testo inviato.

## Scenari alternativi
- **A1 — Agente non autenticato**: l'errore dice di aprirlo una volta nel terminale per accedere, con l'ultima riga d'errore dell'agente (verificato dal test del modulo `agents.rs`).
- **A2 — Agente scelto e poi disinstallato**: le finestre dell'AI dicono che non è installato e di sceglierne un altro.

## Regole
- L'agente gira in una cartella temporanea vuota: Claude Code senza strumenti (`--tools ""`) e senza salvare la sessione, Codex `--sandbox read-only --ephemeral`, Antigravity CLI `--sandbox`; istruzioni, dati e schema della risposta in un solo testo (stdin; per Antigravity come argomento o, su Windows se lungo, in un file della cartella).
- L'agente si cerca nel PATH, nel PATH della shell di login e nelle cartelle degli installatori: un'app aperta dal Dock non ha il PATH del terminale.
- Pseudonimi come per OpenRouter; con gli agenti valgono i termini del loro servizio.

## Criteri di validazione
- [x] Claude Code con la versione, Codex «non installato» e non selezionabile.
- [x] Con Claude Code nessun campo per la chiave; «Prova» → «Claude Code risponde.»
- [x] La regola proposta arriva dall'agente (richiesta marcata `agent: claude`), senza «Bellandi».

## Riferimenti
- Interfaccia: `src/features/settings/SettingsDialog.tsx`, `src/features/ai/common.tsx`, `src/lib/aiModel.ts`, `src/lib/api.ts` (`call` aggiunge `engine`)
- Backend: `crates/campanella-app/src/agents.rs`, `ai::Engine`, comandi `ai_agents`, `ai_test`
- Manuale: [Introduzione](../manuale/01-introduzione.md)
