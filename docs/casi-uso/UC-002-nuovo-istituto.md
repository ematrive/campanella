# UC-002 — Creare un nuovo istituto e il primo anno scolastico

| Campo | Valore |
|---|---|
| **Area** | Istituto |
| **Attore** | Referente orario |
| **Frequenza** | Una volta per istituto |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-002-nuovo-istituto.spec.ts](../../tests/casi-uso/uc-002-nuovo-istituto.spec.ts) |

## Precondizioni
- Nessun istituto aperto.

## Postcondizioni
- Esiste un nuovo file `.campanella` con il nome dell'istituto e un anno scolastico vuoto.

## Trigger
L'utente comincia a usare Campanella per il suo istituto.

## Scenario principale
1. L'utente sceglie «Nuovo istituto» e scrive il nome dell'istituto.
2. Con «Avanti» l'app chiede dove salvare il file, lo crea e apre l'istituto, che non ha ancora anni scolastici.
3. «Nuovo anno» con nome 2026/27 e dati di partenza «Anno vuoto» crea l'anno; la scheda Dati dice che è vuoto.
4. Nella scheda Bozze «Genera bozze» è disattivato e l'app spiega perché: non ci sono lezioni da mettere in orario.

## Scenari alternativi
- **A1 — File esistente**: se l'utente sceglie un file che esiste già, l'app non lo sovrascrive, mostra «il file … esiste già» e resta sul benvenuto.
- **A2 — Annulla nella scelta del file**: non si crea nulla e nessun istituto si apre.

## Regole
- Il nome dell'istituto non può essere vuoto («Avanti» disattivato; il backend rifiuta un nome vuoto).
- Due anni dello stesso istituto non possono avere lo stesso nome.

## Criteri di validazione
- [x] Dopo il passo 2 il nome in alto è quello scritto e compare «Nessun anno scolastico in questo istituto.»
- [x] Dopo il passo 3 compare «Questo anno scolastico è ancora vuoto.»
- [x] «Genera bozze» è disattivato con il messaggio sulle lezioni mancanti.
- [x] A1: messaggio «esiste già», nessun istituto aperto.
- [x] A2: il backend non ha istituti aperti (`school` → null).

## Riferimenti
- Interfaccia: `src/features/welcome/Welcome.tsx`, `src/App.tsx` (finestra «Nuovo anno scolastico»)
- Backend: `school_new`, `year_new`, `generate_start` (`crates/campanella-app/src/api.rs`), `Store::create` (`store.rs`)
- Manuale: [Primi passi](../manuale/02-primi-passi.md)
