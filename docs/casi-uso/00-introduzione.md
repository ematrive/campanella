# Campanella — Casi d'uso

I casi d'uso descrivono **cosa fa chi usa Campanella** e **cosa deve succedere**, passo per passo. Ognuno ha un **test automatico** che lo esegue sull'app vera: Playwright usa l'interfaccia in Chromium, e dietro l'interfaccia c'è il backend vero (`campanella-e2e`), con il file dell'istituto e il motore di calcolo veri. Il test è il caso d'uso eseguito: stessi passi, stessi nomi (`1.`, `A1.`, `E1.`), e i criteri di validazione sono le sue verifiche.

A differenza di SinLog, qui non c'è un registro delle esecuzioni a mano: i test girano in CI a ogni push, in italiano, e il risultato è nella pagina Actions del repository.

## 1. Struttura e convenzioni

```
docs/casi-uso/
  00-introduzione.md            # questo file: convenzioni, modello, inventario
  UC-NNN-<slug>.md              # un caso d'uso
tests/casi-uso/
  fixtures.ts                   # backend per worker, risposte ai dialoghi, T() per le due lingue
  uc-NNN-<slug>.spec.ts         # il test del caso d'uso UC-NNN
```

- **ID** `UC-NNN`: stabile, **mai riusato** se il caso d'uso viene tolto.
- **Stato**: `bozza` (scritto, senza test) → `automatizzato` (con test che passa in CI).
- Ogni caso d'uso ha il suo test e ogni test il suo caso d'uso: `pnpm docs:check` lo verifica (`scripts/uc-check.mjs`).
- Una funzione nuova dell'app porta con sé: il caso d'uso, il suo test, il capitolo del manuale (vedi `CLAUDE.md`).

## 2. Attori

| Attore | Chi è |
|---|---|
| **Referente orario** | Chi prepara l'orario: vicepreside, collaboratore del dirigente, docente incaricato. Usa tutte le funzioni. |
| **Chi consulta** | Dirigente, segreteria, docenti: guardano e stampano l'orario definitivo. |

L'app è per un computer e un utente alla volta: non ci sono ruoli né permessi.

## 3. Come si eseguono i test

```bash
cargo build -p campanella-app --bin campanella-e2e   # il backend per i test
pnpm test:uc                                          # tutti i casi d'uso, in italiano
pnpm test:uc:en                                       # in inglese
pnpm exec playwright test uc-004                      # uno solo
SAT_RUNNER=/percorso/sat_runner pnpm test:uc          # con CP-SAT (senza: Pumpkin)
pnpm docs:screenshots                                 # le immagini del manuale (MANUAL=1)
```

## 4. Modello del caso d'uso

```markdown
# UC-NNN — <Titolo>

| Campo | Valore |
|---|---|
| **Area** | <area> |
| **Attore** | <attore> |
| **Frequenza** | <quanto spesso> |
| **Stato** | bozza / automatizzato |
| **Test** | [tests/casi-uso/uc-NNN-<slug>.spec.ts](../../tests/casi-uso/uc-NNN-<slug>.spec.ts) |

## Precondizioni
## Postcondizioni
## Trigger
## Scenario principale
1. ...
## Scenari alternativi
- **A1 — ...**: ...
- **E1 — <errore>**: ...
## Regole
## Criteri di validazione
- [x] ...
## Riferimenti
```

## 5. Inventario

| ID | Titolo | Area |
|---|---|---|
| [UC-001](UC-001-scuola-di-esempio.md) | Provare l'app con la scuola di esempio | Primi passi |
| [UC-002](UC-002-nuovo-istituto.md) | Creare un nuovo istituto e il primo anno scolastico | Istituto |
| [UC-003](UC-003-riaprire-istituto.md) | Riaprire un istituto | Istituto |
| [UC-004](UC-004-generare-bozze.md) | Generare le bozze dell'orario | Bozze |
| [UC-005](UC-005-fermare-generazione.md) | Fermare una generazione lunga | Bozze |
| [UC-006](UC-006-scegliere-definitivo.md) | Scegliere la bozza che diventa l'orario definitivo | Orario |
| [UC-007](UC-007-consultare-orario.md) | Consultare l'orario per classe e per docente | Orario |
| [UC-008](UC-008-stampare.md) | Stampare l'orario di una classe, di tutte le classi, di tutti i docenti | Stampa |
| [UC-009](UC-009-nuovo-anno.md) | Preparare il nuovo anno scolastico copiando il precedente | Anni scolastici |
| [UC-010](UC-010-lingua-e-guida.md) | Leggere la guida e cambiare lingua | Aiuto |
| [UC-011](UC-011-inserire-dati.md) | Inserire i dati: plessi, docenti, classi, materie | Dati |
| [UC-012](UC-012-regole.md) | Le regole dei docenti, con i moduli | Regole |
| [UC-013](UC-013-regole-a-parole.md) | Le regole scritte a parole, trasformate dall'AI | Regole |
| [UC-014](UC-014-backup.md) | Fare un backup e ripristinarlo | Istituto |
| [UC-015](UC-015-demo.md) | La demo per presentare l'app ai docenti | Primi passi |
| [UC-016](UC-016-modifica-a-mano.md) | Modificare a mano l'orario definitivo | Orario |
| [UC-017](UC-017-sostituzione.md) | Sostituire un docente durante l'anno, con lo storico delle versioni | Durante l'anno |
| [UC-018](UC-018-rigenerare-alcuni.md) | Un cambio durante l'anno: nuove bozze che cambiano il meno possibile | Durante l'anno |
| [UC-019](UC-019-novita.md) | Le novità dopo un aggiornamento | Aiuto |
| [UC-020](UC-020-richieste-di-tutti.md) | Le richieste di tutti i docenti in una volta | Regole |
| [UC-021](UC-021-risolvere-avvisi.md) | Risolvere gli avvisi: rimedi verificati e spiegazione | Orario |
| [UC-022](UC-022-confrontare-bozze.md) | Confrontare due bozze | Bozze |
| [UC-023](UC-023-chiedi-alla-guida.md) | Chiedere alla guida | Aiuto |
| [UC-024](UC-024-agente-installato.md) | Usare un agente installato al posto di OpenRouter | AI |
| [UC-025](UC-025-assistente.md) | L'assistente, in ogni pagina | AI |

Totale: 25 casi d'uso, tutti automatizzati.
