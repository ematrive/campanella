# UC-023 — Chiedere alla guida

| Campo | Valore |
|---|---|
| **Area** | Aiuto |
| **Attore** | Tutti |
| **Frequenza** | Quando non si trova come fare una cosa |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-023-chiedi-alla-guida.spec.ts](../../tests/casi-uso/uc-023-chiedi-alla-guida.spec.ts) |

## Precondizioni
- La chiave di OpenRouter inserita (non serve un istituto aperto). Nel test OpenRouter è un server finto (`fixtures.ts`): se con la domanda arriva il manuale senza immagini, risponde con un link al capitolo sulle regole.

## Postcondizioni
- Nessuna: la domanda non cambia niente.

## Trigger
L'utente non sa come fare una cosa e preferisce chiederla a parole invece di cercare nei capitoli.

## Scenario principale
1. Nella guida, «Chiedi alla guida»: si scrive la domanda e si preme «Chiedi»; la risposta, in Markdown, cita i pulsanti e i capitoli.
2. All'AI arrivano il manuale nella lingua dell'interfaccia (senza le righe delle immagini) e la domanda.
3. Il link nella risposta apre il capitolo.

## Scenari alternativi
- **A1 — Senza chiave**: la guida dice dove inserirla e «Chiedi» è disattivato.
- **A2 — Con un istituto aperto**: «Chiedi alla guida» apre la colonna dell'assistente (UC-025), che sa anche in che pagina sei.

## Regole
- Nessun dato della scuola: solo la domanda e il manuale (`ai_help`); l'interfaccia chiede di non scrivere nomi di docenti.
- La risposta è nella lingua dell'interfaccia; il modello è quello scelto in Impostazioni.

## Criteri di validazione
- [x] La risposta compare e cita «Nuova regola».
- [x] Il messaggio inviato contiene il capitolo `04-regole.md`, nessuna immagine e la domanda.
- [x] Il link apre «Le regole dei docenti».
- [x] Senza chiave, avviso e pulsante disattivato.

## Riferimenti
- Interfaccia: `src/features/help/Guide.tsx`
- Backend: `ai_help` (`crates/campanella-app/src/api.rs`), `help_body` (`ai.rs`)
- Manuale: [Introduzione](../manuale/01-introduzione.md)
