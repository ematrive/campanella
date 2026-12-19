# UC-001 — Provare l'app con la scuola di esempio

| Campo | Valore |
|---|---|
| **Area** | Primi passi |
| **Attore** | Referente orario |
| **Frequenza** | La prima volta |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-001-scuola-di-esempio.spec.ts](../../tests/casi-uso/uc-001-scuola-di-esempio.spec.ts) |

## Precondizioni
- Nessun istituto aperto (prima installazione, o dopo «Chiudi istituto»).

## Postcondizioni
- Esiste un file `.campanella` con l'istituto comprensivo di esempio e l'anno 2026/27 (dati inventati, `crates/orario-core/src/sample.rs`).
- L'istituto è aperto sull'anno 2026/27, scheda Dati.

## Trigger
L'utente vuole vedere come funziona l'app senza inserire dati veri.

## Scenario principale
1. All'avvio, senza istituti, l'app mostra la schermata di benvenuto.
2. L'utente sceglie «Prova con la scuola di esempio»; l'app chiede dove salvare il file.
3. L'app crea il file e apre l'istituto di esempio sull'anno 2026/27, scheda Dati.
4. La scheda Dati mostra il riepilogo (plessi, docenti, classi, ore, lezioni, regole) e le tabelle di plessi, docenti e classi; nessun «Dati da controllare».
5. Le regole dei docenti sono scritte in parole, ognuna con il suo peso (obbligatoria, importante, preferenza).

## Scenari alternativi
- **A1 — Annulla nella scelta del file**: non succede nulla (stesso comportamento di UC-002 A2).

## Regole
- La scuola di esempio ha 3 plessi in 2 paesi (infanzia e primaria a Borgo, secondaria a Valle), docenti su più plessi e regole di tutti e tre i pesi.

## Criteri di validazione
- [x] Il nome dell'istituto in alto è «Istituto comprensivo di esempio» e l'anno scelto è 2026/27.
- [x] Il file esiste sul disco nel percorso scelto.
- [x] Il riepilogo coincide con i dati del backend (`year`): 3 plessi e i totali di docenti, classi, ore, lezioni, regole.
- [x] Le regole mostrano il nome del docente e i tre pesi.

## Riferimenti
- Interfaccia: `src/features/welcome/Welcome.tsx`, `src/features/year/DataView.tsx`
- Backend: comando `school_new` con `sample: true` (`crates/campanella-app/src/api.rs`)
- Manuale: [Primi passi](../manuale/02-primi-passi.md), [I dati di un anno scolastico](../manuale/03-dati.md)
