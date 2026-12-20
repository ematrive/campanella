# UC-003 — Riaprire un istituto

| Campo | Valore |
|---|---|
| **Area** | Istituto |
| **Attore** | Referente orario, chi consulta |
| **Frequenza** | Ogni giorno di lavoro |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-003-riaprire-istituto.spec.ts](../../tests/casi-uso/uc-003-riaprire-istituto.spec.ts) |

## Precondizioni
- Esiste un file `.cmpn` (qui: la scuola di esempio creata come in UC-001).

## Postcondizioni
- L'istituto è aperto; l'elenco «Aperti di recente» è aggiornato.

## Trigger
L'utente riprende il lavoro, anche dopo aver chiuso l'app.

## Scenario principale
1. Chiuso l'istituto («Chiudi istituto»), il benvenuto lo mostra tra gli «Aperti di recente», con nome e percorso.
2. Un clic sull'elenco lo riapre.
3. Al riavvio dell'app si riapre da solo l'ultimo istituto usato.
4. «Apri istituto…» apre un file scelto dall'utente.

## Scenari alternativi
- **A1 — Togliere dall'elenco**: la crocetta toglie l'istituto dagli «Aperti di recente»; il file resta.
- **A2 — Estensione vecchia**: un file `.campanella` (Campanella 0.1) si apre come un `.cmpn`; lo stesso vale per i backup `.campanella-backup`.
- **E1 — File non di Campanella**: l'app rifiuta un file che non è un archivio di Campanella, con un messaggio, e resta sul benvenuto.
- **E3 — L'interfaccia non parte**: se lo script dell'interfaccia non si carica, o c'è un errore prima che compaia, o l'avvio non finisce entro 20 secondi, la finestra mostra «Campanella non è riuscita ad avviarsi» con il testo dell'errore da copiare, invece di restare vuota (o nera, col tema scuro).
- **E2 — File di una versione più nuova**: l'app chiede di aggiornarsi (verificato dal test del backend, non da questo).

## Regole
- L'elenco dei recenti è del computer (memoria dell'interfaccia), al massimo 8 istituti.

## Criteri di validazione
- [x] I recenti mostrano nome e percorso; un clic riapre l'istituto.
- [x] Dopo il ricaricamento della pagina, senza istituti aperti nel backend, l'app riapre l'ultimo.
- [x] E1: messaggio «non è un archivio di Campanella».
- [x] A1: l'elenco dei recenti sparisce quando è vuoto.
- [x] A2: un file `vecchio.campanella` si apre.
- [x] E3: con un errore nello script dell'interfaccia prima che React disegni compare il riquadro, con il testo dell'errore.

## Riferimenti
- Interfaccia: `src/features/welcome/Welcome.tsx`, `src/lib/recent.ts`, avvio in `src/App.tsx`
- Backend: `school_open`, `Store::open` (`crates/campanella-app/src/store.rs`)
- Manuale: [Primi passi](../manuale/02-primi-passi.md)
